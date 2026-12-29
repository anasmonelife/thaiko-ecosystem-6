DROP POLICY "Signed-in staff can view drafting rules" ON public.garment_drafting_rules;
CREATE POLICY "Staff with a role can view drafting rules" ON public.garment_drafting_rules
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = (SELECT auth.uid())));

DROP POLICY "Signed-in staff can view cutting settings" ON public.garment_cutting_settings;
CREATE POLICY "Staff with a role can view cutting settings" ON public.garment_cutting_settings
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = (SELECT auth.uid())));

DROP POLICY "Signed-in staff can view pattern pieces" ON public.garment_pattern_pieces;
CREATE POLICY "Staff with a role can view pattern pieces" ON public.garment_pattern_pieces
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = (SELECT auth.uid())));

DROP POLICY "Signed-in staff can view measurement templates" ON public.measurement_templates;
CREATE POLICY "Staff with a role can view measurement templates" ON public.measurement_templates
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = (SELECT auth.uid())));