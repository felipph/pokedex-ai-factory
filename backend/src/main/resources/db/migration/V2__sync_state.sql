-- One sync status row. The catalog tables stay untouched until a sync succeeds.
-- Rollback: DROP TABLE IF EXISTS sync_state;

CREATE TABLE sync_state (
    id SMALLINT NOT NULL,
    status VARCHAR(16) NOT NULL,
    started_at TIMESTAMPTZ,
    finished_at TIMESTAMPTZ,
    message VARCHAR(255),
    imported_count INTEGER,
    CONSTRAINT sync_state_pkey PRIMARY KEY (id),
    CONSTRAINT sync_state_id_check CHECK (id = 1),
    CONSTRAINT sync_state_status_check CHECK (status IN ('IDLE', 'RUNNING', 'SUCCESS', 'ERROR'))
);

INSERT INTO sync_state (id, status)
VALUES (1, 'IDLE');
