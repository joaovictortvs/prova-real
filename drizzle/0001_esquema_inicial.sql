CREATE TYPE "public"."categoria_orgao" AS ENUM('policia_civil', 'policia_militar', 'policia_federal', 'policia_rodoviaria_federal', 'tribunal', 'ministerio_publico', 'prefeitura', 'orgao_estadual', 'orgao_federal', 'conselho_profissional', 'outro');--> statement-breakpoint
CREATE TYPE "public"."classificacao" AS ENUM('fonte', 'automatica', 'manual');--> statement-breakpoint
CREATE TYPE "public"."cronometro" AS ENUM('nenhum', 'progressivo', 'regressivo');--> statement-breakpoint
CREATE TYPE "public"."dificuldade" AS ENUM('facil', 'media', 'dificil');--> statement-breakpoint
CREATE TYPE "public"."esfera" AS ENUM('federal', 'estadual', 'municipal');--> statement-breakpoint
CREATE TYPE "public"."gabarito_status" AS ENUM('preliminar', 'definitivo');--> statement-breakpoint
CREATE TYPE "public"."nivel_escolaridade" AS ENUM('fundamental', 'medio', 'tecnico', 'superior');--> statement-breakpoint
CREATE TYPE "public"."origem_resposta" AS ENUM('avulsa', 'simulado', 'revisao');--> statement-breakpoint
CREATE TYPE "public"."papel" AS ENUM('estudante', 'admin');--> statement-breakpoint
CREATE TYPE "public"."tema" AS ENUM('sistema', 'claro', 'escuro');--> statement-breakpoint
CREATE TYPE "public"."tipo_questao" AS ENUM('multipla_escolha', 'certo_errado');--> statement-breakpoint
CREATE TYPE "public"."tipo_simulado" AS ENUM('personalizado', 'aleatorio', 'revisao');--> statement-breakpoint
CREATE TABLE "alternativas" (
	"questao_id" integer NOT NULL,
	"letra" char(1) NOT NULL,
	"texto" text NOT NULL,
	CONSTRAINT "alternativas_questao_id_letra_pk" PRIMARY KEY("questao_id","letra")
);
--> statement-breakpoint
CREATE TABLE "assuntos" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "assuntos_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nome" text NOT NULL,
	"disciplina_id" integer NOT NULL,
	"pai_id" integer,
	CONSTRAINT "assuntos_disciplinaId_paiId_nome_unique" UNIQUE NULLS NOT DISTINCT("disciplina_id","pai_id","nome")
);
--> statement-breakpoint
CREATE TABLE "bancas" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "bancas_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"sigla" text NOT NULL,
	"nome" text,
	CONSTRAINT "bancas_sigla_unique" UNIQUE("sigla")
);
--> statement-breakpoint
CREATE TABLE "cargos" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "cargos_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nome" text NOT NULL,
	CONSTRAINT "cargos_nome_unique" UNIQUE("nome")
);
--> statement-breakpoint
CREATE TABLE "concursos" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "concursos_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nome" text NOT NULL,
	"ano" smallint NOT NULL,
	"edital_url" text,
	"orgao_id" integer NOT NULL,
	"banca_id" integer NOT NULL,
	CONSTRAINT "concursos_orgaoId_bancaId_nome_ano_unique" UNIQUE("orgao_id","banca_id","nome","ano")
);
--> statement-breakpoint
CREATE TABLE "disciplinas" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "disciplinas_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nome" text NOT NULL,
	CONSTRAINT "disciplinas_nome_unique" UNIQUE("nome")
);
--> statement-breakpoint
CREATE TABLE "estados" (
	"uf" char(2) PRIMARY KEY NOT NULL,
	"nome" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "filtros_salvos" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "filtros_salvos_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"usuario_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"filtros" jsonb NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "filtros_salvos_usuarioId_nome_unique" UNIQUE("usuario_id","nome")
);
--> statement-breakpoint
CREATE TABLE "fontes" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "fontes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nome" text NOT NULL,
	"url" text,
	"licenca" text,
	CONSTRAINT "fontes_nome_unique" UNIQUE("nome")
);
--> statement-breakpoint
CREATE TABLE "importacoes" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "importacoes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"usuario_id" uuid,
	"arquivo" text NOT NULL,
	"criadas" integer NOT NULL,
	"atualizadas" integer NOT NULL,
	"inalteradas" integer NOT NULL,
	"erros" jsonb NOT NULL,
	"em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "municipios" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "municipios_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nome" text NOT NULL,
	"uf" char(2) NOT NULL,
	CONSTRAINT "municipios_uf_nome_unique" UNIQUE("uf","nome")
);
--> statement-breakpoint
CREATE TABLE "orgaos" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "orgaos_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nome" text NOT NULL,
	"sigla" text,
	"categoria" "categoria_orgao" NOT NULL,
	"esfera" "esfera" NOT NULL,
	"uf" char(2),
	"municipio_id" integer,
	CONSTRAINT "orgaos_nome_uf_municipioId_unique" UNIQUE NULLS NOT DISTINCT("nome","uf","municipio_id")
);
--> statement-breakpoint
CREATE TABLE "preferencias" (
	"usuario_id" uuid PRIMARY KEY NOT NULL,
	"tema" "tema" DEFAULT 'sistema' NOT NULL,
	"concurso_alvo" text,
	"meta_diaria" smallint DEFAULT 20 NOT NULL,
	"questoes_por_pagina" smallint DEFAULT 10 NOT NULL,
	"questoes_por_simulado" smallint DEFAULT 20 NOT NULL,
	"cronometro" "cronometro" DEFAULT 'progressivo' NOT NULL,
	"ocultar_desatualizadas" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "provas" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "provas_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nome" text NOT NULL,
	"ano" smallint NOT NULL,
	"data_aplicacao" date,
	"concurso_id" integer NOT NULL,
	"cargo_id" integer,
	"fonte_id" integer NOT NULL,
	"nivel" "nivel_escolaridade",
	"gabarito_status" "gabarito_status",
	"url_prova" text,
	"url_gabarito" text,
	CONSTRAINT "provas_concursoId_nome_unique" UNIQUE("concurso_id","nome")
);
--> statement-breakpoint
CREATE TABLE "questoes" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "questoes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"prova_id" integer NOT NULL,
	"numero" smallint NOT NULL,
	"tipo" "tipo_questao" NOT NULL,
	"texto_apoio" text,
	"enunciado" text NOT NULL,
	"gabarito" char(1),
	"anulada" boolean DEFAULT false NOT NULL,
	"desatualizada" boolean DEFAULT false NOT NULL,
	"alerta" text,
	"disciplina_id" integer NOT NULL,
	"assunto_id" integer NOT NULL,
	"subassunto_id" integer,
	"classificacao" "classificacao" DEFAULT 'fonte' NOT NULL,
	"dificuldade" "dificuldade",
	"comentario" text,
	"comentario_fonte" text,
	"total_respostas" integer DEFAULT 0 NOT NULL,
	"total_acertos" integer DEFAULT 0 NOT NULL,
	"criada_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizada_em" timestamp with time zone DEFAULT now() NOT NULL,
	"busca" "tsvector" GENERATED ALWAYS AS (to_tsvector('pt_busca', coalesce(texto_apoio, '') || ' ' || enunciado)) STORED,
	CONSTRAINT "questoes_provaId_numero_unique" UNIQUE("prova_id","numero"),
	CONSTRAINT "gabarito_ou_anulada" CHECK ("questoes"."anulada" or "questoes"."gabarito" is not null)
);
--> statement-breakpoint
CREATE TABLE "recuperacoes" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"usuario_id" uuid NOT NULL,
	"expira_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "respostas" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "respostas_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"usuario_id" uuid NOT NULL,
	"questao_id" integer NOT NULL,
	"letra" char(1) NOT NULL,
	"correta" boolean,
	"tempo_seg" integer DEFAULT 0 NOT NULL,
	"origem" "origem_resposta" DEFAULT 'avulsa' NOT NULL,
	"simulado_id" uuid,
	"em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "revisoes" (
	"usuario_id" uuid NOT NULL,
	"assunto_id" integer NOT NULL,
	"dominio" double precision NOT NULL,
	"facilidade" double precision NOT NULL,
	"intervalo_dias" integer NOT NULL,
	"proxima_em" timestamp with time zone NOT NULL,
	"ultimo_erro_em" timestamp with time zone NOT NULL,
	"adicionado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "revisoes_usuario_id_assunto_id_pk" PRIMARY KEY("usuario_id","assunto_id")
);
--> statement-breakpoint
CREATE TABLE "sessoes" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"usuario_id" uuid NOT NULL,
	"criada_em" timestamp with time zone DEFAULT now() NOT NULL,
	"expira_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "simulado_questoes" (
	"simulado_id" uuid NOT NULL,
	"questao_id" integer NOT NULL,
	"ordem" smallint NOT NULL,
	"letra" char(1),
	"marcada" boolean DEFAULT false NOT NULL,
	"tempo_seg" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "simulado_questoes_simulado_id_questao_id_pk" PRIMARY KEY("simulado_id","questao_id"),
	CONSTRAINT "simulado_questoes_simuladoId_ordem_unique" UNIQUE("simulado_id","ordem")
);
--> statement-breakpoint
CREATE TABLE "simulados" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tipo" "tipo_simulado" NOT NULL,
	"titulo" text NOT NULL,
	"config" jsonb NOT NULL,
	"cronometro" "cronometro" DEFAULT 'nenhum' NOT NULL,
	"limite_seg" integer,
	"iniciado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"finalizado_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "tentativas_acesso" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "tentativas_acesso_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"chave" text NOT NULL,
	"em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"email" text NOT NULL,
	"senha_hash" text NOT NULL,
	"papel" "papel" DEFAULT 'estudante' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "alternativas" ADD CONSTRAINT "alternativas_questao_id_questoes_id_fk" FOREIGN KEY ("questao_id") REFERENCES "public"."questoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assuntos" ADD CONSTRAINT "assuntos_disciplina_id_disciplinas_id_fk" FOREIGN KEY ("disciplina_id") REFERENCES "public"."disciplinas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assuntos" ADD CONSTRAINT "assuntos_pai_id_assuntos_id_fk" FOREIGN KEY ("pai_id") REFERENCES "public"."assuntos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concursos" ADD CONSTRAINT "concursos_orgao_id_orgaos_id_fk" FOREIGN KEY ("orgao_id") REFERENCES "public"."orgaos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concursos" ADD CONSTRAINT "concursos_banca_id_bancas_id_fk" FOREIGN KEY ("banca_id") REFERENCES "public"."bancas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "filtros_salvos" ADD CONSTRAINT "filtros_salvos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "importacoes" ADD CONSTRAINT "importacoes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "municipios" ADD CONSTRAINT "municipios_uf_estados_uf_fk" FOREIGN KEY ("uf") REFERENCES "public"."estados"("uf") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orgaos" ADD CONSTRAINT "orgaos_uf_estados_uf_fk" FOREIGN KEY ("uf") REFERENCES "public"."estados"("uf") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orgaos" ADD CONSTRAINT "orgaos_municipio_id_municipios_id_fk" FOREIGN KEY ("municipio_id") REFERENCES "public"."municipios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preferencias" ADD CONSTRAINT "preferencias_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provas" ADD CONSTRAINT "provas_concurso_id_concursos_id_fk" FOREIGN KEY ("concurso_id") REFERENCES "public"."concursos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provas" ADD CONSTRAINT "provas_cargo_id_cargos_id_fk" FOREIGN KEY ("cargo_id") REFERENCES "public"."cargos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provas" ADD CONSTRAINT "provas_fonte_id_fontes_id_fk" FOREIGN KEY ("fonte_id") REFERENCES "public"."fontes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questoes" ADD CONSTRAINT "questoes_prova_id_provas_id_fk" FOREIGN KEY ("prova_id") REFERENCES "public"."provas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questoes" ADD CONSTRAINT "questoes_disciplina_id_disciplinas_id_fk" FOREIGN KEY ("disciplina_id") REFERENCES "public"."disciplinas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questoes" ADD CONSTRAINT "questoes_assunto_id_assuntos_id_fk" FOREIGN KEY ("assunto_id") REFERENCES "public"."assuntos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questoes" ADD CONSTRAINT "questoes_subassunto_id_assuntos_id_fk" FOREIGN KEY ("subassunto_id") REFERENCES "public"."assuntos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recuperacoes" ADD CONSTRAINT "recuperacoes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "respostas" ADD CONSTRAINT "respostas_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "respostas" ADD CONSTRAINT "respostas_questao_id_questoes_id_fk" FOREIGN KEY ("questao_id") REFERENCES "public"."questoes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "respostas" ADD CONSTRAINT "respostas_simulado_id_simulados_id_fk" FOREIGN KEY ("simulado_id") REFERENCES "public"."simulados"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revisoes" ADD CONSTRAINT "revisoes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revisoes" ADD CONSTRAINT "revisoes_assunto_id_assuntos_id_fk" FOREIGN KEY ("assunto_id") REFERENCES "public"."assuntos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessoes" ADD CONSTRAINT "sessoes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulado_questoes" ADD CONSTRAINT "simulado_questoes_simulado_id_simulados_id_fk" FOREIGN KEY ("simulado_id") REFERENCES "public"."simulados"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulado_questoes" ADD CONSTRAINT "simulado_questoes_questao_id_questoes_id_fk" FOREIGN KEY ("questao_id") REFERENCES "public"."questoes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulados" ADD CONSTRAINT "simulados_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assuntos_pai_id_index" ON "assuntos" USING btree ("pai_id");--> statement-breakpoint
CREATE INDEX "concursos_banca_id_index" ON "concursos" USING btree ("banca_id");--> statement-breakpoint
CREATE INDEX "orgaos_categoria_index" ON "orgaos" USING btree ("categoria");--> statement-breakpoint
CREATE INDEX "orgaos_uf_index" ON "orgaos" USING btree ("uf");--> statement-breakpoint
CREATE INDEX "provas_cargo_id_index" ON "provas" USING btree ("cargo_id");--> statement-breakpoint
CREATE INDEX "provas_ano_index" ON "provas" USING btree ("ano");--> statement-breakpoint
CREATE INDEX "questoes_disciplina_id_assunto_id_index" ON "questoes" USING btree ("disciplina_id","assunto_id");--> statement-breakpoint
CREATE INDEX "questoes_assunto_id_index" ON "questoes" USING btree ("assunto_id");--> statement-breakpoint
CREATE INDEX "questoes_subassunto_id_index" ON "questoes" USING btree ("subassunto_id");--> statement-breakpoint
CREATE INDEX "questoes_busca_idx" ON "questoes" USING gin ("busca");--> statement-breakpoint
CREATE INDEX "recuperacoes_usuario_id_index" ON "recuperacoes" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "respostas_usuario_id_em_index" ON "respostas" USING btree ("usuario_id","em");--> statement-breakpoint
CREATE INDEX "respostas_usuario_id_questao_id_index" ON "respostas" USING btree ("usuario_id","questao_id");--> statement-breakpoint
CREATE INDEX "respostas_questao_id_index" ON "respostas" USING btree ("questao_id");--> statement-breakpoint
CREATE INDEX "revisoes_usuario_id_proxima_em_index" ON "revisoes" USING btree ("usuario_id","proxima_em");--> statement-breakpoint
CREATE INDEX "sessoes_usuario_id_index" ON "sessoes" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "simulados_usuario_id_iniciado_em_index" ON "simulados" USING btree ("usuario_id","iniciado_em");--> statement-breakpoint
CREATE INDEX "tentativas_acesso_chave_em_index" ON "tentativas_acesso" USING btree ("chave","em");--> statement-breakpoint
CREATE UNIQUE INDEX "usuarios_email_idx" ON "usuarios" USING btree (lower("email"));