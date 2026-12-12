-- Local catalog. Reading never calls PokéAPI; sync publishes rows into these tables.
-- Rollback: DROP TABLE IF EXISTS pokemon_ability, pokemon_stat, pokemon_type, pokemon;

CREATE TABLE pokemon (
    national_number INTEGER NOT NULL,
    name VARCHAR(255) NOT NULL,
    image BYTEA NOT NULL,
    image_content_type VARCHAR(255) NOT NULL,
    CONSTRAINT pokemon_pkey PRIMARY KEY (national_number),
    CONSTRAINT pokemon_name_key UNIQUE (name)
);

CREATE TABLE pokemon_type (
    national_number INTEGER NOT NULL,
    slot INTEGER NOT NULL,
    name VARCHAR(255) NOT NULL,
    CONSTRAINT pokemon_type_pkey PRIMARY KEY (national_number, slot),
    CONSTRAINT pokemon_type_national_number_fkey
        FOREIGN KEY (national_number) REFERENCES pokemon (national_number) ON DELETE CASCADE
);

CREATE TABLE pokemon_stat (
    national_number INTEGER NOT NULL,
    slot INTEGER NOT NULL,
    name VARCHAR(255) NOT NULL,
    base_value INTEGER NOT NULL,
    CONSTRAINT pokemon_stat_pkey PRIMARY KEY (national_number, slot),
    CONSTRAINT pokemon_stat_national_number_fkey
        FOREIGN KEY (national_number) REFERENCES pokemon (national_number) ON DELETE CASCADE
);

CREATE TABLE pokemon_ability (
    national_number INTEGER NOT NULL,
    slot INTEGER NOT NULL,
    name VARCHAR(255) NOT NULL,
    is_hidden BOOLEAN NOT NULL,
    CONSTRAINT pokemon_ability_pkey PRIMARY KEY (national_number, slot),
    CONSTRAINT pokemon_ability_national_number_fkey
        FOREIGN KEY (national_number) REFERENCES pokemon (national_number) ON DELETE CASCADE
);
