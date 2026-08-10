
-- Enums
CREATE TYPE public.hazard_class AS ENUM ('none','flammable','corrosive','toxic','oxidizer','reactive','health','environmental');
CREATE TYPE public.chemical_status AS ENUM ('active','expired','near_expiry','low_stock','archived');
CREATE TYPE public.audit_action AS ENUM ('created','updated','archived','restored','deleted');

-- Chemicals
CREATE TABLE public.chemicals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  cas_number TEXT,
  quantity NUMERIC NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'g',
  location TEXT,
  expiry_date DATE,
  hazard_class public.hazard_class NOT NULL DEFAULT 'none',
  ghs_category TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  min_stock NUMERIC NOT NULL DEFAULT 0,
  supplier JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT,
  status public.chemical_status NOT NULL DEFAULT 'active',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX chemicals_name_idx ON public.chemicals (lower(name));
CREATE INDEX chemicals_status_idx ON public.chemicals (status);
CREATE INDEX chemicals_hazard_idx ON public.chemicals (hazard_class);
CREATE INDEX chemicals_expiry_idx ON public.chemicals (expiry_date);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.chemicals TO authenticated;
GRANT ALL ON public.chemicals TO service_role;

ALTER TABLE public.chemicals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view chemicals"
  ON public.chemicals FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated can create chemicals"
  ON public.chemicals FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Creators or admins can update chemicals"
  ON public.chemicals FOR UPDATE TO authenticated
  USING (auth.uid() = created_by OR public.has_role(auth.uid(), 'administrator'))
  WITH CHECK (auth.uid() = created_by OR public.has_role(auth.uid(), 'administrator'));

CREATE POLICY "Admins can delete chemicals"
  ON public.chemicals FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'administrator'));

CREATE TRIGGER chemicals_set_updated_at
  BEFORE UPDATE ON public.chemicals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Audit log
CREATE TABLE public.chemical_audit_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  chemical_id UUID NOT NULL REFERENCES public.chemicals(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action public.audit_action NOT NULL,
  diff JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX chemical_audit_log_chemical_idx ON public.chemical_audit_log (chemical_id, created_at DESC);

GRANT SELECT, INSERT ON public.chemical_audit_log TO authenticated;
GRANT ALL ON public.chemical_audit_log TO service_role;

ALTER TABLE public.chemical_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view audit log"
  ON public.chemical_audit_log FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated can insert audit log"
  ON public.chemical_audit_log FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = actor_id);

-- Auto-compute status from expiry / stock
CREATE OR REPLACE FUNCTION public.compute_chemical_status()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status = 'archived' THEN
    RETURN NEW;
  END IF;
  IF NEW.expiry_date IS NOT NULL AND NEW.expiry_date < CURRENT_DATE THEN
    NEW.status := 'expired';
  ELSIF NEW.expiry_date IS NOT NULL AND NEW.expiry_date <= (CURRENT_DATE + INTERVAL '30 days') THEN
    NEW.status := 'near_expiry';
  ELSIF NEW.min_stock > 0 AND NEW.quantity <= NEW.min_stock THEN
    NEW.status := 'low_stock';
  ELSE
    NEW.status := 'active';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER chemicals_compute_status
  BEFORE INSERT OR UPDATE ON public.chemicals
  FOR EACH ROW EXECUTE FUNCTION public.compute_chemical_status();

-- Seed ~30 realistic chemicals
INSERT INTO public.chemicals (name, cas_number, quantity, unit, location, expiry_date, hazard_class, ghs_category, min_stock, supplier, notes) VALUES
('Acetone', '67-64-1', 2500, 'mL', 'Cabinet A-1 (Flammables)', CURRENT_DATE + 180, 'flammable', ARRAY['H225','H319','H336'], 500, '{"name":"Sigma-Aldrich","contact":"orders@sial.com"}', 'Common solvent; keep away from ignition sources.'),
('Methanol', '67-56-1', 1000, 'mL', 'Cabinet A-1 (Flammables)', CURRENT_DATE + 90, 'toxic', ARRAY['H225','H301','H311','H331','H370'], 250, '{"name":"Fisher Scientific"}', 'Highly toxic if swallowed or inhaled.'),
('Ethanol (Absolute)', '64-17-5', 5000, 'mL', 'Cabinet A-1 (Flammables)', CURRENT_DATE + 365, 'flammable', ARRAY['H225','H319'], 1000, '{"name":"VWR"}', 'Denatured grade available on request.'),
('Isopropanol', '67-63-0', 3000, 'mL', 'Cabinet A-1 (Flammables)', CURRENT_DATE + 200, 'flammable', ARRAY['H225','H319','H336'], 500, '{"name":"Sigma-Aldrich"}', NULL),
('Sulfuric Acid 98%', '7664-93-9', 500, 'mL', 'Cabinet B-2 (Acids)', CURRENT_DATE + 400, 'corrosive', ARRAY['H290','H314'], 250, '{"name":"Merck"}', 'Add acid to water, never the reverse.'),
('Hydrochloric Acid 37%', '7647-01-0', 1000, 'mL', 'Cabinet B-2 (Acids)', CURRENT_DATE + 240, 'corrosive', ARRAY['H290','H314','H335'], 500, '{"name":"Merck"}', NULL),
('Nitric Acid 70%', '7697-37-2', 500, 'mL', 'Cabinet B-2 (Acids)', CURRENT_DATE + 180, 'oxidizer', ARRAY['H272','H290','H314','H331'], 250, '{"name":"Fisher Scientific"}', 'Strong oxidizer; store away from organics.'),
('Sodium Hydroxide', '1310-73-2', 2000, 'g', 'Cabinet B-3 (Bases)', CURRENT_DATE + 800, 'corrosive', ARRAY['H290','H314'], 500, '{"name":"Sigma-Aldrich"}', 'Hygroscopic pellets.'),
('Potassium Hydroxide', '1310-58-3', 1000, 'g', 'Cabinet B-3 (Bases)', CURRENT_DATE + 700, 'corrosive', ARRAY['H290','H302','H314'], 250, '{"name":"VWR"}', NULL),
('Ammonium Hydroxide 28%', '1336-21-6', 500, 'mL', 'Cabinet B-3 (Bases)', CURRENT_DATE + 120, 'corrosive', ARRAY['H290','H314','H335','H400'], 250, '{"name":"Merck"}', 'Volatile; use fume hood.'),
('Hydrogen Peroxide 30%', '7722-84-1', 1000, 'mL', 'Cabinet C-1 (Oxidizers)', CURRENT_DATE + 60, 'oxidizer', ARRAY['H302','H318','H335'], 500, '{"name":"Sigma-Aldrich"}', 'Refrigerate; avoid contamination.'),
('Potassium Permanganate', '7722-64-7', 500, 'g', 'Cabinet C-1 (Oxidizers)', CURRENT_DATE + 500, 'oxidizer', ARRAY['H272','H302','H410'], 100, '{"name":"Fisher Scientific"}', NULL),
('Sodium Chloride', '7647-14-5', 5000, 'g', 'Shelf D-1', CURRENT_DATE + 1000, 'none', ARRAY[]::TEXT[], 1000, '{"name":"VWR"}', 'ACS reagent grade.'),
('Sodium Bicarbonate', '144-55-8', 3000, 'g', 'Shelf D-1', CURRENT_DATE + 900, 'none', ARRAY[]::TEXT[], 500, '{"name":"Sigma-Aldrich"}', NULL),
('Glucose (D-)', '50-99-7', 2000, 'g', 'Shelf D-2', CURRENT_DATE + 400, 'none', ARRAY[]::TEXT[], 500, '{"name":"Sigma-Aldrich"}', NULL),
('Ethyl Acetate', '141-78-6', 2500, 'mL', 'Cabinet A-1 (Flammables)', CURRENT_DATE + 300, 'flammable', ARRAY['H225','H319','H336'], 500, '{"name":"Fisher Scientific"}', NULL),
('Toluene', '108-88-3', 2000, 'mL', 'Cabinet A-1 (Flammables)', CURRENT_DATE + 250, 'health', ARRAY['H225','H304','H315','H336','H361d','H373'], 500, '{"name":"Sigma-Aldrich"}', 'Reproductive toxicity — see SDS.'),
('Dichloromethane', '75-09-2', 1000, 'mL', 'Cabinet E-1 (Halogenated)', CURRENT_DATE + 150, 'health', ARRAY['H315','H319','H335','H336','H351','H373'], 250, '{"name":"Merck"}', 'Suspected carcinogen.'),
('Chloroform', '67-66-3', 500, 'mL', 'Cabinet E-1 (Halogenated)', CURRENT_DATE + 120, 'toxic', ARRAY['H302','H315','H319','H331','H336','H351','H361d','H372'], 250, '{"name":"Sigma-Aldrich"}', 'Store in dark; forms phosgene.'),
('Diethyl Ether', '60-29-7', 500, 'mL', 'Cabinet A-1 (Flammables)', CURRENT_DATE + 45, 'flammable', ARRAY['H224','H302','H336'], 250, '{"name":"Fisher Scientific"}', 'Peroxide former; check before distillation.'),
('n-Hexane', '110-54-3', 1000, 'mL', 'Cabinet A-1 (Flammables)', CURRENT_DATE + 200, 'health', ARRAY['H225','H304','H315','H336','H361f','H373','H411'], 500, '{"name":"VWR"}', NULL),
('Formaldehyde 37%', '50-00-0', 500, 'mL', 'Cabinet F-1 (Carcinogens)', CURRENT_DATE + 90, 'toxic', ARRAY['H301','H311','H314','H317','H331','H350','H370'], 250, '{"name":"Sigma-Aldrich"}', 'Known carcinogen; strict controls.'),
('Phenol', '108-95-2', 250, 'g', 'Cabinet F-1 (Carcinogens)', CURRENT_DATE + 300, 'toxic', ARRAY['H301','H311','H314','H331','H341','H373'], 100, '{"name":"Merck"}', NULL),
('Silver Nitrate', '7761-88-8', 100, 'g', 'Safe G-1 (Precious)', CURRENT_DATE + 700, 'oxidizer', ARRAY['H272','H290','H314','H410'], 25, '{"name":"Sigma-Aldrich"}', 'Store in amber bottle.'),
('Copper(II) Sulfate', '7758-98-7', 500, 'g', 'Shelf D-3', CURRENT_DATE + 500, 'environmental', ARRAY['H302','H315','H319','H410'], 100, '{"name":"VWR"}', NULL),
('Iron(III) Chloride', '7705-08-0', 500, 'g', 'Shelf D-3', CURRENT_DATE + 400, 'corrosive', ARRAY['H290','H302','H315','H318'], 100, '{"name":"Fisher Scientific"}', NULL),
('Ammonium Persulfate', '7727-54-0', 500, 'g', 'Cabinet C-1 (Oxidizers)', CURRENT_DATE + 15, 'oxidizer', ARRAY['H272','H302','H315','H317','H319','H334','H335'], 250, '{"name":"Sigma-Aldrich"}', 'NEAR EXPIRY — reorder.'),
('Sodium Azide', '26628-22-8', 25, 'g', 'Safe G-2 (Highly toxic)', CURRENT_DATE + 200, 'toxic', ARRAY['H300','H310','H373','H400','H410'], 10, '{"name":"Sigma-Aldrich"}', 'DO NOT flush — forms explosive azides with metals.'),
('Acetonitrile (HPLC)', '75-05-8', 4000, 'mL', 'Cabinet A-1 (Flammables)', CURRENT_DATE - 5, 'flammable', ARRAY['H225','H302','H312','H319','H332'], 1000, '{"name":"Fisher Scientific"}', 'EXPIRED — dispose according to SOP.'),
('Sodium Sulfate (Anhydrous)', '7757-82-6', 2000, 'g', 'Shelf D-2', CURRENT_DATE + 900, 'none', ARRAY[]::TEXT[], 500, '{"name":"VWR"}', 'Drying agent.'),
('Magnesium Sulfate (Anhydrous)', '7487-88-9', 1000, 'g', 'Shelf D-2', CURRENT_DATE + 900, 'none', ARRAY[]::TEXT[], 250, '{"name":"Sigma-Aldrich"}', 'Drying agent.'),
('Tetrahydrofuran (THF)', '109-99-9', 20, 'mL', 'Cabinet A-1 (Flammables)', CURRENT_DATE + 180, 'flammable', ARRAY['H225','H302','H319','H335','H351'], 250, '{"name":"Sigma-Aldrich"}', 'LOW STOCK — reorder.');
