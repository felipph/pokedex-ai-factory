-- Generation, level-up moves, encounters, and the single-type chart.
-- Reading still uses only Postgres. The new column stays null until the next sync.
-- Rollback:
--   DROP TABLE IF EXISTS pokemon_encounter_version, pokemon_encounter, pokemon_move, type_matchup;
--   ALTER TABLE pokemon DROP CONSTRAINT IF EXISTS pokemon_generation_check;
--   ALTER TABLE pokemon DROP COLUMN IF EXISTS generation;

ALTER TABLE pokemon ADD COLUMN generation SMALLINT NULL;

ALTER TABLE pokemon ADD CONSTRAINT pokemon_generation_check
    CHECK (generation IS NULL OR generation BETWEEN 1 AND 9);

CREATE TABLE pokemon_move (
    national_number INTEGER NOT NULL,
    slot INTEGER NOT NULL,
    move_name VARCHAR(255) NOT NULL,
    level INTEGER NOT NULL,
    move_type VARCHAR(64) NOT NULL,
    power INTEGER NULL,
    damage_class VARCHAR(32) NULL,
    CONSTRAINT pokemon_move_pkey PRIMARY KEY (national_number, slot),
    CONSTRAINT pokemon_move_national_number_fkey
        FOREIGN KEY (national_number) REFERENCES pokemon (national_number) ON DELETE CASCADE,
    CONSTRAINT pokemon_move_national_number_move_name_key UNIQUE (national_number, move_name),
    CONSTRAINT pokemon_move_level_check CHECK (level >= 0),
    CONSTRAINT pokemon_move_power_check CHECK (power IS NULL OR power >= 0)
);

CREATE TABLE pokemon_encounter (
    national_number INTEGER NOT NULL,
    slot INTEGER NOT NULL,
    location_area VARCHAR(255) NOT NULL,
    region VARCHAR(64) NOT NULL,
    max_chance INTEGER NOT NULL,
    CONSTRAINT pokemon_encounter_pkey PRIMARY KEY (national_number, slot),
    CONSTRAINT pokemon_encounter_national_number_fkey
        FOREIGN KEY (national_number) REFERENCES pokemon (national_number) ON DELETE CASCADE,
    CONSTRAINT pokemon_encounter_national_number_location_area_key UNIQUE (national_number, location_area),
    CONSTRAINT pokemon_encounter_max_chance_check CHECK (max_chance >= 0)
);

CREATE TABLE pokemon_encounter_version (
    national_number INTEGER NOT NULL,
    slot INTEGER NOT NULL,
    version_name VARCHAR(255) NOT NULL,
    CONSTRAINT pokemon_encounter_version_pkey PRIMARY KEY (national_number, slot, version_name),
    CONSTRAINT pokemon_encounter_version_encounter_fkey
        FOREIGN KEY (national_number, slot)
            REFERENCES pokemon_encounter (national_number, slot) ON DELETE CASCADE
);

CREATE TABLE type_matchup (
    attacking_type VARCHAR(64) NOT NULL,
    defending_type VARCHAR(64) NOT NULL,
    multiplier NUMERIC(3, 2) NOT NULL,
    CONSTRAINT type_matchup_pkey PRIMARY KEY (attacking_type, defending_type),
    CONSTRAINT type_matchup_multiplier_check CHECK (multiplier IN (0, 0.5, 1, 2))
);
