
-- =====================================================
-- AGRIMITRA: MY FARMS & FIELDS
-- Phase 1: Database Migration
-- =====================================================

-- 1. FARMS TABLE
CREATE TABLE IF NOT EXISTS public.farms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES auth.users(id) ON DELETE CASCADE,

    farm_name TEXT NOT NULL
        CHECK (length(trim(farm_name)) > 0),

    village TEXT,
    mandal TEXT,
    district TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT farms_id_user_unique UNIQUE (id, user_id)
);


-- 2. FARM FIELDS TABLE
CREATE TABLE IF NOT EXISTS public.farm_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    farm_id UUID NOT NULL,
    user_id UUID NOT NULL
        REFERENCES auth.users(id) ON DELETE CASCADE,

    field_name TEXT NOT NULL
        CHECK (length(trim(field_name)) > 0),

    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    gps_accuracy_m DOUBLE PRECISION,

    boundary_geojson JSONB,

    area_sqm NUMERIC(14,2),
    area_acres NUMERIC(14,4),

    mapping_method TEXT NOT NULL DEFAULT 'manual'
        CHECK (mapping_method IN ('gps', 'manual', 'hybrid')),

    captured_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT farm_fields_farm_owner_fk
        FOREIGN KEY (farm_id, user_id)
        REFERENCES public.farms(id, user_id)
        ON DELETE CASCADE,

    CONSTRAINT farm_fields_id_user_unique
        UNIQUE (id, user_id),

    CONSTRAINT farm_fields_latitude_check
        CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),

    CONSTRAINT farm_fields_longitude_check
        CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),

    CONSTRAINT farm_fields_coordinate_pair_check
        CHECK (
            (latitude IS NULL AND longitude IS NULL)
            OR
            (latitude IS NOT NULL AND longitude IS NOT NULL)
        ),

    CONSTRAINT farm_fields_accuracy_check
        CHECK (gps_accuracy_m IS NULL OR gps_accuracy_m >= 0),

    CONSTRAINT farm_fields_area_sqm_check
        CHECK (area_sqm IS NULL OR area_sqm >= 0),

    CONSTRAINT farm_fields_area_acres_check
        CHECK (area_acres IS NULL OR area_acres >= 0),

    CONSTRAINT farm_fields_boundary_check
        CHECK (
            boundary_geojson IS NULL
            OR (
                jsonb_typeof(boundary_geojson) = 'object'
                AND boundary_geojson->>'type'
                    IN ('Polygon', 'MultiPolygon')
            )
        )
);


-- 3. FIELD CROP RECORDS TABLE
CREATE TABLE IF NOT EXISTS public.field_crop_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    field_id UUID NOT NULL,
    user_id UUID NOT NULL
        REFERENCES auth.users(id) ON DELETE CASCADE,

    crop_name TEXT NOT NULL
        CHECK (length(trim(crop_name)) > 0),

    crop_variety TEXT,
    season TEXT,

    sowing_date DATE,
    expected_harvest_date DATE,

    irrigation_method TEXT,

    status TEXT NOT NULL DEFAULT 'planned'
        CHECK (
            status IN (
                'planned',
                'active',
                'harvested',
                'cancelled'
            )
        ),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT field_crop_records_field_owner_fk
        FOREIGN KEY (field_id, user_id)
        REFERENCES public.farm_fields(id, user_id)
        ON DELETE CASCADE,

    CONSTRAINT crop_dates_check
        CHECK (
            sowing_date IS NULL
            OR expected_harvest_date IS NULL
            OR expected_harvest_date >= sowing_date
        )
);


-- 4. INDEXES
CREATE INDEX IF NOT EXISTS farms_user_id_idx
    ON public.farms(user_id);

CREATE INDEX IF NOT EXISTS farm_fields_user_id_idx
    ON public.farm_fields(user_id);

CREATE INDEX IF NOT EXISTS farm_fields_farm_id_idx
    ON public.farm_fields(farm_id);

CREATE INDEX IF NOT EXISTS field_crop_records_user_id_idx
    ON public.field_crop_records(user_id);

CREATE INDEX IF NOT EXISTS field_crop_records_field_id_idx
    ON public.field_crop_records(field_id);


-- 5. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.farms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farm_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.field_crop_records ENABLE ROW LEVEL SECURITY;


-- 6. FARMS POLICIES
DROP POLICY IF EXISTS "farm_select_own"
    ON public.farms;

CREATE POLICY "farm_select_own"
    ON public.farms
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "farm_insert_own"
    ON public.farms;

CREATE POLICY "farm_insert_own"
    ON public.farms
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "farm_update_own"
    ON public.farms;

CREATE POLICY "farm_update_own"
    ON public.farms
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "farm_delete_own"
    ON public.farms;

CREATE POLICY "farm_delete_own"
    ON public.farms
    FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);


-- 7. FARM FIELDS POLICIES
DROP POLICY IF EXISTS "field_select_own"
    ON public.farm_fields;

CREATE POLICY "field_select_own"
    ON public.farm_fields
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "field_insert_own"
    ON public.farm_fields;

CREATE POLICY "field_insert_own"
    ON public.farm_fields
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "field_update_own"
    ON public.farm_fields;

CREATE POLICY "field_update_own"
    ON public.farm_fields
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "field_delete_own"
    ON public.farm_fields;

CREATE POLICY "field_delete_own"
    ON public.farm_fields
    FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);


-- 8. CROP RECORD POLICIES
DROP POLICY IF EXISTS "crop_select_own"
    ON public.field_crop_records;

CREATE POLICY "crop_select_own"
    ON public.field_crop_records
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "crop_insert_own"
    ON public.field_crop_records;

CREATE POLICY "crop_insert_own"
    ON public.field_crop_records
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "crop_update_own"
    ON public.field_crop_records;

CREATE POLICY "crop_update_own"
    ON public.field_crop_records
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "crop_delete_own"
    ON public.field_crop_records;

CREATE POLICY "crop_delete_own"
    ON public.field_crop_records
    FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);


-- 9. TABLE PERMISSIONS
GRANT SELECT, INSERT, UPDATE, DELETE
ON public.farms,
   public.farm_fields,
   public.field_crop_records
TO authenticated;


-- 10. TABLE DOCUMENTATION
COMMENT ON TABLE public.farms IS
'AgriMitra: farms registered by authenticated users.';

COMMENT ON TABLE public.farm_fields IS
'AgriMitra: GPS locations and optional GeoJSON field boundaries.';

COMMENT ON TABLE public.field_crop_records IS
'AgriMitra: crop records associated with individual farm fields.';

-- =====================================================
-- END OF MIGRATION
-- =====================================================
