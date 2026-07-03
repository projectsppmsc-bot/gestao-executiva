-- Gestão Executiva - Check Financeiro
-- Schema inicial do Supabase (MVP)
--
-- Como usar:
-- 1. Abra o SQL Editor do seu projeto Supabase.
-- 2. Cole e execute este arquivo inteiro.
-- 3. Copie a URL e a anon key do projeto para o arquivo .env.local
--    (veja .env.local.example).
--
-- Observação sobre segurança: este MVP é uma ferramenta interna de uso
-- pessoal (sem tela de login). As policies abaixo liberam acesso total
-- via anon key. Se o app for exposto publicamente no futuro, troque para
-- autenticação real e restrinja as policies antes disso.

create extension if not exists pgcrypto;

-- =========================================================
-- PESSOAS
-- =========================================================
create table if not exists pessoas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  tipo text not null check (tipo in ('chefe', 'familiar', 'empresa', 'outro')),
  observacoes text,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

-- =========================================================
-- CARTÕES
-- =========================================================
create table if not exists cartoes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  banco text not null,
  final_cartao text not null,
  pessoa_id uuid references pessoas(id) on delete set null,
  dia_fechamento smallint not null check (dia_fechamento between 1 and 31),
  dia_vencimento smallint not null check (dia_vencimento between 1 and 31),
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

-- =========================================================
-- CATEGORIAS
-- =========================================================
create table if not exists categorias (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

-- =========================================================
-- LANÇAMENTOS
-- =========================================================
create table if not exists lancamentos (
  id uuid primary key default gen_random_uuid(),
  data_compra date not null,
  descricao text not null,
  valor numeric(12, 2) not null,
  pessoa_id uuid references pessoas(id) on delete set null,
  cartao_id uuid references cartoes(id) on delete set null,
  categoria_id uuid references categorias(id) on delete set null,
  status text not null default 'pendente' check (
    status in ('pendente', 'conferido', 'reembolso', 'pessoal', 'empresa', 'parcelado', 'ignorar')
  ),
  parcela_atual smallint,
  total_parcelas smallint,
  observacao text,
  origem text not null default 'manual' check (origem in ('manual', 'print', 'importacao')),
  print_url text,
  created_at timestamptz not null default now()
);

create index if not exists lancamentos_data_compra_idx on lancamentos (data_compra);
create index if not exists lancamentos_status_idx on lancamentos (status);
create index if not exists lancamentos_pessoa_idx on lancamentos (pessoa_id);
create index if not exists lancamentos_cartao_idx on lancamentos (cartao_id);
create index if not exists lancamentos_categoria_idx on lancamentos (categoria_id);

-- =========================================================
-- IMPORTAÇÕES DE PRINT (histórico de OCR)
-- =========================================================
create table if not exists importacoes_prints (
  id uuid primary key default gen_random_uuid(),
  arquivo_url text,
  texto_ocr text,
  status text not null default 'pendente',
  created_at timestamptz not null default now()
);

-- =========================================================
-- CATEGORIAS INICIAIS
-- =========================================================
insert into categorias (nome) values
  ('Alimentação'),
  ('Mercado'),
  ('Farmácia'),
  ('Carro'),
  ('Combustível'),
  ('Viagem'),
  ('Casa'),
  ('Escola/Filhos'),
  ('Empréstimo'),
  ('Reembolso'),
  ('Assinaturas'),
  ('Saúde'),
  ('Presente'),
  ('Empresa'),
  ('Outros')
on conflict (nome) do nothing;

-- =========================================================
-- STORAGE: bucket para os prints das faturas
-- =========================================================
insert into storage.buckets (id, name, public)
values ('prints', 'prints', true)
on conflict (id) do nothing;

-- =========================================================
-- RLS (acesso liberado para o MVP - ver observação no topo do arquivo)
-- =========================================================
alter table pessoas enable row level security;
alter table cartoes enable row level security;
alter table categorias enable row level security;
alter table lancamentos enable row level security;
alter table importacoes_prints enable row level security;

drop policy if exists "allow_all_pessoas" on pessoas;
create policy "allow_all_pessoas" on pessoas for all using (true) with check (true);

drop policy if exists "allow_all_cartoes" on cartoes;
create policy "allow_all_cartoes" on cartoes for all using (true) with check (true);

drop policy if exists "allow_all_categorias" on categorias;
create policy "allow_all_categorias" on categorias for all using (true) with check (true);

drop policy if exists "allow_all_lancamentos" on lancamentos;
create policy "allow_all_lancamentos" on lancamentos for all using (true) with check (true);

drop policy if exists "allow_all_importacoes_prints" on importacoes_prints;
create policy "allow_all_importacoes_prints" on importacoes_prints for all using (true) with check (true);

drop policy if exists "allow_all_storage_prints" on storage.objects;
create policy "allow_all_storage_prints" on storage.objects for all
  using (bucket_id = 'prints') with check (bucket_id = 'prints');
