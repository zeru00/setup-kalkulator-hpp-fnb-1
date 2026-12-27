# Kalkulator HPP & Simulasi Harga Jual F&B

Aplikasi web MVP sederhana dan modular untuk menghitung Harga Pokok Penjualan (HPP), harga jual rekomendasi, margin laba kotor, food cost %, serta simulasi kenaikan harga bahan baku untuk usaha F&B (UMKM/kafe/kedai).

Dibangun dengan **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **PostgreSQL (kompatibel dengan Neon/Supabase)**, dan **Drizzle ORM**.

---

## Fitur Utama

1. **Dashboard (`/`)** — ringkasan jumlah bahan, jumlah resep, rata-rata food cost %, dan indikator peringatan jika melewati target.
2. **CRUD Bahan Baku (`/ingredients`)** — tambah/edit/hapus bahan dengan konversi otomatis dari `kg`/`g`, `L`/`ml`, atau `pcs`/`lusin` ke base unit (`g`, `ml`, `pcs`).
3. **Builder Resep & Kalkulator HPP (`/recipes`)** — atur takaran & waste %, lihat rincian biaya bahan baku, overhead %, kemasan per porsi, HPP per porsi, harga jual rekomendasi (pembulatan ke atas kelipatan `Rp500` atau `Rp1.000`), dan laba kotor per porsi.
4. **Simulasi Kenaikan Harga Bahan** — slider dan preset (`+10%`, `+25%`, `+40%`) untuk menguji dampak perubahan harga bahan terhadap HPP & margin tanpa mengubah data asli di database.
5. **Export CSV (`/api/recipes/export`)** — unduh ringkasan HPP resep (termasuk hasil simulasi aktif) dalam format CSV UTF-8 yang rapi dibuka di Excel/Google Sheets.

---

## Rumus & Logika HPP (`src/lib/hpp.ts`)

Seluruh perhitungan dipusatkan di `src/lib/hpp.ts` dan memakai aritmatika integer `BigInt` (skala mikro-Rupiah & basis points) agar bebas dari bug floating-point JavaScript.

1. **Konversi Base Unit**: `MASS → g`, `VOLUME → ml`, `COUNT → pcs`.
2. **Takaran Kotor (dengan Waste %)**:
   `takaran_kotor = takaran_bersih / (1 - waste_pct / 100)`
3. **Biaya Bahan Baku per Item**:
   `biaya_item = (harga_beli_paket × faktor_simulasi) × (takaran_kotor / isi_kemasan_base)`
4. **Overhead & Kemasan**:
   - `overhead = total_bahan_baku × (overhead_pct / 100)`
   - `HPP_per_porsi = (total_bahan_baku + overhead) / yield_portions + packaging_cost_per_porsi`
5. **Harga Jual Rekomendasi**:
   `harga_mentah = HPP_per_porsi / (target_food_cost_pct / 100)`
   Lalu dibulatkan **ke atas** ke kelipatan `Rp500` atau `Rp1.000` agar food cost aktual tidak melewati target.

---

## Skema Database (3 Tabel)

| Tabel | Kolom Utama |
| --- | --- |
| `ingredients` | `id`, `name`, `category` (`MASS` \| `VOLUME` \| `COUNT`), `base_unit`, `pack_qty_base`, `purchase_price_idr`, `waste_pct`, `updated_at` |
| `recipes` | `id`, `name`, `yield_portions`, `packaging_cost_idr`, `overhead_pct`, `target_food_cost_pct`, `created_at` |
| `recipe_items` | `id`, `recipe_id` (FK → `recipes`), `ingredient_id` (FK → `ingredients`), `qty_base` |

---

## Struktur Folder

```text
src/
├── app/
│   ├── api/
│   │   ├── ingredients/         # REST API CRUD bahan baku
│   │   └── recipes/             # REST API CRUD resep + /export CSV
│   ├── ingredients/page.tsx     # Halaman kelola bahan baku
│   ├── recipes/
│   │   ├── page.tsx             # Daftar resep & simulasi global
│   │   ├── new/page.tsx         # Buat resep baru
│   │   └── [id]/page.tsx        # Detail, edit & simulasi per resep
│   └── page.tsx                 # Dashboard ringkas
├── components/                  # Komponen UI (AppShell, IngredientsManager, RecipesOverview, RecipeBuilder)
├── db/
│   ├── schema.ts                # Definisi 3 tabel Drizzle ORM
│   ├── index.ts                 # Koneksi PostgreSQL pool
│   └── seed.ts                  # Seed data F&B Indonesia (Es Kopi Susu, Nasi Goreng, dll.)
└── lib/
    ├── hpp.ts                   # Single source of truth kalkulasi HPP (BigInt)
    ├── hpp.test.ts              # Unit test Vitest
    ├── units.ts                 # Konversi unit ke base unit
    ├── validation.ts            # Validasi input Zod
    ├── csv.ts                   # Generator CSV UTF-8 BOM
    ├── db-errors.ts             # Pesan error PostgreSQL ramah pengguna
    ├── format.ts                # Format Rupiah & persentase Indonesia
    ├── queries.ts               # Helper query server
    └── types.ts                 # Tipe DTO bersama
```

---

## Setup Lokal

### 1. Install dependensi

```bash
npm install
```

### 2. Siapkan Environment Variable

Salin `.env.example` menjadi `.env`:

```bash
# Windows PowerShell
Copy-Item .env.example .env

# macOS / Linux
cp .env.example .env
```

Isi `DATABASE_URL` dengan koneksi PostgreSQL (bisa dari Neon, Supabase, atau PostgreSQL lokal).

### 3. Push Skema & Seed Data Contoh

```bash
npm run db:push
npm run db:seed
```

Data contoh yang otomatis masuk: **Es Kopi Susu Gula Aren**, **Nasi Goreng Ayam Kampung**, **Matcha Latte Dingin**, **Es Teh Vanila**, beserta 15 bahan baku umum F&B Indonesia.

### 4. Jalankan Unit Test

```bash
npm test
```

### 5. Jalankan Server Development

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

---

## Push ke GitHub & Deploy ke Vercel

### 1. Push ke GitHub

```bash
git init
git add .
git commit -m "feat: MVP kalkulator HPP dan simulasi harga jual F&B"
git branch -M main
git remote add origin https://github.com/<username>/<nama-repo>.git
git push -u origin main
```

> Pastikan file `.env` **tidak** ikut ter-commit (sudah diabaikan oleh `.gitignore`).

### 2. Set Database & Environment Variable di Vercel

1. Buat project PostgreSQL gratis di **Neon** atau **Supabase**.
2. Salin connection string PostgreSQL (tambahkan `?sslmode=require` bila belum ada).
3. Di dashboard Vercel → **Add New Project** → pilih repository GitHub Anda.
4. Pada bagian **Environment Variables**, tambahkan:
   - Key: `DATABASE_URL`
   - Value: *(connection string PostgreSQL dari Neon/Supabase)*
5. Klik **Deploy**.

### 3. Catatan Migrasi Database Production

Setelah `DATABASE_URL` production tersedia, jalankan migrasi & seed dari komputer lokal (atau CI) dengan mengarah ke URL production:

- **Opsi cepat MVP (langsung sinkron skema):**
  ```bash
  npm run db:push
  ```
- **Opsi migrasi terversi (disarankan saat kolaborasi tim):**
  ```bash
  npm run db:generate   # membuat file SQL di folder drizzle/
  npm run db:migrate    # menjalankan migrasi ke database
  ```
- **Isi data awal (opsional, aman dijalankan ulang / idempotent):**
  ```bash
  npm run db:seed
  ```

---

## Perintah Penting

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan server development |
| `npm run build` | Build production Next.js |
| `npm test` | Menjalankan unit test HPP (Vitest) |
| `npm run typecheck` | Mengecek tipe TypeScript |
| `npm run lint` | Menjalankan ESLint |
| `npm run db:push` | Sinkronisasi skema Drizzle ke PostgreSQL |
| `npm run db:generate` | Membuat file migrasi SQL |
| `npm run db:migrate` | Menjalankan migrasi SQL |
| `npm run db:seed` | Mengisi data contoh F&B Indonesia |
| `npm run db:studio` | Membuka GUI Drizzle Studio |
