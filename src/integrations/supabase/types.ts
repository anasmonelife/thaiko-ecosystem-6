export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      customer_measurements: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          customer_id: string
          id: string
          measured_at: string
          measured_by: string
          model_id: string
          model_version: number
          notes: string | null
          revision_of: string | null
          status: string
          unit: string
          updated_at: string
          values: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          customer_id: string
          id?: string
          measured_at?: string
          measured_by?: string
          model_id: string
          model_version?: number
          notes?: string | null
          revision_of?: string | null
          status?: string
          unit?: string
          updated_at?: string
          values?: NonNullable<Json>
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          measured_at?: string
          measured_by?: string
          model_id?: string
          model_version?: number
          notes?: string | null
          revision_of?: string | null
          status?: string
          unit?: string
          updated_at?: string
          values?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "customer_measurements_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_measurements_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "garment_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_measurements_revision_of_fkey"
            columns: ["revision_of"]
            isOneToOne: false
            referencedRelation: "customer_measurements"
            referencedColumns: ["id"]
          },
        ]
      }
            customer_credentials: {
        Row: {
          created_at: string
          customer_id: string
          password_hash: string
          password_salt: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          password_hash: string
          password_salt: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          password_hash?: string
          password_salt?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_credentials_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: true
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_sessions: {
        Row: {
          created_at: string
          customer_id: string
          expires_at: string
          id: string
          token_hash: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          expires_at: string
          id?: string
          token_hash: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          expires_at?: string
          id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_sessions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }

      customers: {
        Row: {
          address_note: string | null
          created_at: string
          created_by: string
          full_name: string
          id: string
          panchayath_id: string | null
          phone: string
          updated_at: string
          ward_number: number | null
        }
        ComputedFields: never
        Insert: {
          address_note?: string | null
          created_at?: string
          created_by?: string
          full_name: string
          id?: string
          panchayath_id?: string | null
          phone: string
          updated_at?: string
          ward_number?: number | null
        }
        Update: {
          address_note?: string | null
          created_at?: string
          created_by?: string
          full_name?: string
          id?: string
          panchayath_id?: string | null
          phone?: string
          updated_at?: string
          ward_number?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_panchayath_id_fkey"
            columns: ["panchayath_id"]
            isOneToOne: false
            referencedRelation: "panchayaths"
            referencedColumns: ["id"]
          },
        ]
      }
      cutting_forecasts: {
        Row: {
          created_at: string
          created_by: string
          customer_measurement_id: string
          cutting_plan_snapshot: NonNullable<Json>
          fabric_mode: string
          id: string
          layout_snapshot: NonNullable<Json>
          material_length: number
          material_width: number
          model_id: string
          model_version: number
          unit: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          customer_measurement_id: string
          cutting_plan_snapshot: NonNullable<Json>
          fabric_mode: string
          id?: string
          layout_snapshot: NonNullable<Json>
          material_length: number
          material_width: number
          model_id: string
          model_version?: number
          unit?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          customer_measurement_id?: string
          cutting_plan_snapshot?: NonNullable<Json>
          fabric_mode?: string
          id?: string
          layout_snapshot?: NonNullable<Json>
          material_length?: number
          material_width?: number
          model_id?: string
          model_version?: number
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "cutting_forecasts_customer_measurement_id_fkey"
            columns: ["customer_measurement_id"]
            isOneToOne: false
            referencedRelation: "customer_measurements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cutting_forecasts_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "garment_models"
            referencedColumns: ["id"]
          },
        ]
      }
      design_options: {
        Row: {
          category_id: string | null
          created_at: string
          created_by: string | null
          id: string
          image_url: string
          is_active: boolean
          name_en: string
          name_ml: string
          section: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          image_url?: string
          is_active?: boolean
          name_en: string
          name_ml: string
          section: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          image_url?: string
          is_active?: boolean
          name_en?: string
          name_ml?: string
          section?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "design_options_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "garment_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      garment_categories: {
        Row: {
          code_prefix: string
          created_at: string
          id: string
          is_active: boolean
          name_en: string
          name_ml: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code_prefix: string
          created_at?: string
          id: string
          is_active?: boolean
          name_en: string
          name_ml: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          code_prefix?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name_en?: string
          name_ml?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      garment_cutting_settings: {
        Row: {
          armhole_adjustment: number
          created_at: string
          default_hem_allowance: number
          default_seam_allowance: number
          ease_config: NonNullable<Json>
          ease_unit: string
          fabric_stretch: string
          fabric_type: string
          fit_type: string
          front_back_distribution: NonNullable<Json>
          lining_config: NonNullable<Json>
                    model_id: string
          model_version: number
          shoulder_adjustment: number

          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          armhole_adjustment?: number
          created_at?: string
          default_hem_allowance?: number
          default_seam_allowance?: number
          ease_config?: NonNullable<Json>
          ease_unit?: string
          fabric_stretch?: string
          fabric_type?: string
          fit_type?: string
          front_back_distribution?: NonNullable<Json>
                  lining_config?: NonNullable<Json>
          model_id: string
          model_version?: number
          shoulder_adjustment?: number


          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          armhole_adjustment?: number
          created_at?: string
          default_hem_allowance?: number
          default_seam_allowance?: number
          ease_config?: NonNullable<Json>
          ease_unit?: string
          fabric_stretch?: string
          fabric_type?: string
          fit_type?: string
          front_back_distribution?: NonNullable<Json>
          lining_config?: NonNullable<Json>
                    model_id?: string
          model_version?: number
          shoulder_adjustment?: number

          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
                   {
            foreignKeyName: "garment_cutting_settings_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "garment_models"
            referencedColumns: ["id"]
          },

        ]
      }
      garment_drafting_rules: {
        Row: {
          created_at: string
          created_by: string | null
          derived_refs: string[]
          description_en: string
          description_ml: string
          formula_expression: string
          id: string
          is_enabled: boolean
          measurement_refs: string[]
          model_id: string
          model_version: number
          name_en: string
          name_ml: string
          piece_id: string
          rule_key: string
          sort_order: number
          target_dimension: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          derived_refs?: string[]
          description_en?: string
          description_ml?: string
          formula_expression: string
          id?: string
          is_enabled?: boolean
          measurement_refs?: string[]
          model_id: string
          model_version?: number
          name_en: string
          name_ml: string
          piece_id: string
          rule_key: string
          sort_order?: number
          target_dimension: string
          unit?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          derived_refs?: string[]
          description_en?: string
          description_ml?: string
          formula_expression?: string
          id?: string
          is_enabled?: boolean
          measurement_refs?: string[]
          model_id?: string
          model_version?: number
          name_en?: string
          name_ml?: string
          piece_id?: string
          rule_key?: string
          sort_order?: number
          target_dimension?: string
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "garment_drafting_rules_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "garment_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "garment_drafting_rules_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "garment_pattern_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      garment_models: {
        Row: {
          category: string
          code: string
          created_at: string
          created_by: string | null
          data: NonNullable<Json>
          id: string
          name: string
          published_version: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          code: string
          created_at?: string
          created_by?: string | null
          data: NonNullable<Json>
          id: string
          name: string
          published_version?: number
          status?: string
          updated_at?: string
        }
        Update: {
          category?: string
          code?: string
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          id?: string
          name?: string
          published_version?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      garment_pattern_pieces: {
        Row: {
          allowance_unit: string
          code: string
          created_at: string
          created_by: string | null
          cut_quantity: number
          diagram_config: NonNullable<Json>
          drafting_rule_ref: string | null
          fabric_layer: string
          fold_requirement: string
          grainline: string
          hem_allowance: number
          id: string
                   model_id: string
          model_version: number
          name_en: string

          name_ml: string
          notes: string
          piece_type: string
          seam_allowance: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allowance_unit?: string
          code: string
          created_at?: string
          created_by?: string | null
          cut_quantity?: number
          diagram_config?: NonNullable<Json>
          drafting_rule_ref?: string | null
          fabric_layer?: string
          fold_requirement?: string
          grainline?: string
          hem_allowance?: number
          id?: string
                    model_id: string
          model_version?: number
          name_en: string

          name_ml: string
          notes?: string
          piece_type: string
          seam_allowance?: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          allowance_unit?: string
          code?: string
          created_at?: string
          created_by?: string | null
          cut_quantity?: number
          diagram_config?: NonNullable<Json>
          drafting_rule_ref?: string | null
          fabric_layer?: string
          fold_requirement?: string
          grainline?: string
          hem_allowance?: number
          id?: string
                    model_id?: string
          model_version?: number
          name_en?: string

          name_ml?: string
          notes?: string
          piece_type?: string
          seam_allowance?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "garment_pattern_pieces_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "garment_models"
            referencedColumns: ["id"]
          },
        ]
      }
      garment_subcategories: {
        Row: {
          category_id: string
          created_at: string
          id: string
          is_active: boolean
          name_en: string
          name_ml: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          name_en: string
          name_ml: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name_en?: string
          name_ml?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "garment_subcategories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "garment_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      measurement_templates: {
        Row: {
          category_id: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          is_default: boolean
          name_en: string
          name_ml: string
          points: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          name_en: string
          name_ml: string
          points?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          name_en?: string
          name_ml?: string
          points?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_templates_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "garment_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      panchayaths: {
        Row: {
          created_at: string
          created_by: string | null
          district: string
          id: string
          name: string
          state: string
          updated_at: string
          ward_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          district?: string
          id?: string
          name: string
          state?: string
          updated_at?: string
          ward_count: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          district?: string
          id?: string
          name?: string
          state?: string
          updated_at?: string
          ward_count?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          created_by: string | null
          email: string
          full_name: string
          id: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          email?: string
          full_name?: string
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string
          full_name?: string
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      stitching_instructions: {
        Row: {
          category_id: string
          created_at: string
          created_by: string | null
          estimated_minutes: number | null
          id: string
          instructions: string
          is_active: boolean
          sort_order: number
          stage: string
          title_en: string
          title_ml: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          created_by?: string | null
          estimated_minutes?: number | null
          id?: string
          instructions?: string
          is_active?: boolean
          sort_order?: number
          stage?: string
          title_en: string
          title_ml: string
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          created_by?: string | null
          estimated_minutes?: number | null
          id?: string
          instructions?: string
          is_active?: boolean
          sort_order?: number
          stage?: string
          title_en?: string
          title_ml?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stitching_instructions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "garment_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin_user: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role:
        | "super_admin"
        | "admin"
        | "fashion_designer"
        | "measurement_expert"
        | "tailor"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "super_admin",
        "admin",
        "fashion_designer",
        "measurement_expert",
        "tailor",
      ],
    },
  },
} as const
