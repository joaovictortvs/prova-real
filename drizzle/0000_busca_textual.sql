-- Busca em português sem distinção de acentos: "licitacao" encontra "licitação".
CREATE EXTENSION IF NOT EXISTS unaccent;
--> statement-breakpoint
CREATE TEXT SEARCH CONFIGURATION pt_busca (COPY = portuguese);
--> statement-breakpoint
ALTER TEXT SEARCH CONFIGURATION pt_busca
  ALTER MAPPING FOR hword, hword_part, word WITH unaccent, portuguese_stem;
