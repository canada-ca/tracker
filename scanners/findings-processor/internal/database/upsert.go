package database

import (
	"context"
	"fmt"

	"github.com/arangodb/go-driver/v2/arangodb"
	"github.com/canada-ca/tracker/scanners/findings-processor/internal/model"
	"github.com/rs/zerolog/log"
)

type findingUpdatePatch struct {
	LastSeen        string `json:"lastSeen"`
	OccurrenceCount int    `json:"occurrenceCount"`
}

func readFinding(ctx context.Context, db arangodb.Database, key string) (*model.FindingDocument, error) {
	var finding model.FindingDocument
	options := arangodb.QueryOptions{
		Count: true,
		BindVars: map[string]interface{}{
			"key": key,
		},
	}
	query := "FOR f IN additionalFindings FILTER f.findingKey == @key LIMIT 1 RETURN f"

	cursor, err := db.Query(ctx, query, &options)
	if err != nil {
		return nil, err
	}
	defer cursor.Close()

	if cursor.Count() == 0 {
		return nil, nil
	}

	if _, err := cursor.ReadDocument(ctx, &finding); err != nil {
		return nil, err
	}
	return &finding, nil
}

// flagDomainHasAdditionalFindings sets hasAdditionalFindings on the domain
// document. It writes only when the flag is not already true, so repeated
// calls for the same domain cost a read and no write.
func flagDomainHasAdditionalFindings(ctx context.Context, db arangodb.Database, domainKey string) error {
	options := arangodb.QueryOptions{
		BindVars: map[string]interface{}{
			"key": domainKey,
		},
	}
	query := `FOR d IN domains
		FILTER d._key == @key AND d.hasAdditionalFindings != true
		UPDATE d WITH { hasAdditionalFindings: true } IN domains`

	cursor, err := db.Query(ctx, query, &options)
	if err != nil {
		return fmt.Errorf("flag domain %q as having additional findings: %w", domainKey, err)
	}
	defer cursor.Close()

	return nil
}

func UpsertFinding(ctx context.Context, db arangodb.Database, evt model.FindingEvent) error {
	findingsCol, err := db.GetCollection(ctx, "additionalFindings", nil)
	if err != nil {
		log.Warn().Err(err).Msg("failed to find collection")
		return err
	}

	key := evt.DeriveFindingKey()

	finding, err := readFinding(ctx, db, key)
	if err != nil {
		log.Warn().Err(err).Msg("failed to check finding existence")
		return err
	}

	if finding != nil {
		patch := findingUpdatePatch{
			LastSeen:        evt.ObservedAt,
			OccurrenceCount: finding.OccurrenceCount + 1,
		}

		if _, err := findingsCol.UpdateDocument(ctx, finding.Key, patch); err != nil {
			log.Warn().Err(err).Msg("failed to update finding doc")
			return err
		}
	} else {
		newDoc, err := model.NewFindingDocumentFromEvent(evt)
		if err != nil {
			log.Warn().Err(err).Msg("failed to create doc")
			return err
		}

		if _, err := findingsCol.CreateDocument(ctx, newDoc); err != nil {
			log.Warn().Err(err).Msg("failed to create doc")
			return err
		}
	}

	// Runs on both paths so a failed domain write is repaired on redelivery.
	if err := flagDomainHasAdditionalFindings(ctx, db, evt.DomainKey); err != nil {
		log.Warn().Err(err).Msg("failed to flag domain")
		return err
	}

	return nil
}
