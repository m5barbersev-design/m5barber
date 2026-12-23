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
      appointments: {
        Row: {
          created_at: string
          customer_id: string
          ends_at: string
          id: string
          starts_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          ends_at: string
          id?: string
          starts_at: string
          status?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          ends_at?: string
          id?: string
          starts_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          card_code: string
          created_at: string
          first_name: string
          id: string
          last_reminder_at: string | null
          last_visit_at: string | null
          phone: string
          referral_code: string
          referred_by: string | null
          reminded_since_visit: boolean | null
          reminder_count: number
          rewards: number
          stamps: number
        }
        ComputedFields: never
        Insert: {
          card_code: string
          created_at?: string
          first_name: string
          id?: string
          last_reminder_at?: string | null
          last_visit_at?: string | null
          phone: string
          referral_code: string
          referred_by?: string | null
          reminded_since_visit?: never
          reminder_count?: number
          rewards?: number
          stamps?: number
        }
        Update: {
          card_code?: string
          created_at?: string
          first_name?: string
          id?: string
          last_reminder_at?: string | null
          last_visit_at?: string | null
          phone?: string
          referral_code?: string
          referred_by?: string | null
          reminded_since_visit?: never
          reminder_count?: number
          rewards?: number
          stamps?: number
        }
        Relationships: [
          {
            foreignKeyName: "customers_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          booking_capacity: number
          booking_close_time: string
          booking_open_days: number[]
          booking_open_time: string
          booking_slot_minutes: number
          default_country_code: string
          id: boolean
          referral_bonus: number
          reminder_days: number
          reminder_message: string
          salon_name: string
          stamps_per_visit: number
          stamps_required: number
          updated_at: string
          whatsapp_business: boolean
        }
        ComputedFields: never
        Insert: {
          booking_capacity?: number
          booking_close_time?: string
          booking_open_days?: number[]
          booking_open_time?: string
          booking_slot_minutes?: number
          default_country_code?: string
          id?: boolean
          referral_bonus?: number
          reminder_days?: number
          reminder_message?: string
          salon_name?: string
          stamps_per_visit?: number
          stamps_required?: number
          updated_at?: string
          whatsapp_business?: boolean
        }
        Update: {
          booking_capacity?: number
          booking_close_time?: string
          booking_open_days?: number[]
          booking_open_time?: string
          booking_slot_minutes?: number
          default_country_code?: string
          id?: boolean
          referral_bonus?: number
          reminder_days?: number
          reminder_message?: string
          salon_name?: string
          stamps_per_visit?: number
          stamps_required?: number
          updated_at?: string
          whatsapp_business?: boolean
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      visits: {
        Row: {
          created_at: string
          customer_id: string
          id: string
          kind: string
          referrer_id: string | null
          referrer_stamps_added: number
          stamps_added: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          id?: string
          kind: string
          referrer_id?: string | null
          referrer_stamps_added?: number
          stamps_added?: number
        }
        Update: {
          created_at?: string
          customer_id?: string
          id?: string
          kind?: string
          referrer_id?: string | null
          referrer_stamps_added?: number
          stamps_added?: number
        }
        Relationships: [
          {
            foreignKeyName: "visits_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_stamp: { Args: { _customer_id: string }; Returns: Json }
      book_appointment: {
        Args: { _customer_id: string; _starts_at: string }
        Returns: {
          created_at: string
          customer_id: string
          ends_at: string
          id: string
          starts_at: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "appointments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      booking_slots: { Args: { _day: string }; Returns: Json }
      cancel_appointment: { Args: { _customer_id: string }; Returns: number }
      create_customer: {
        Args: { _first_name: string; _phone: string; _referral_code?: string }
        Returns: {
          card_code: string
          created_at: string
          first_name: string
          id: string
          last_reminder_at: string | null
          last_visit_at: string | null
          phone: string
          referral_code: string
          referred_by: string | null
          reminded_since_visit: boolean | null
          reminder_count: number
          rewards: number
          stamps: number
        }
        SetofOptions: {
          from: "*"
          to: "customers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      credit_stamps: {
        Args: { _customer_id: string; _n: number; _required: number }
        Returns: number
      }
      gen_code: { Args: { _len: number }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      mark_reminded: { Args: { _customer_id: string }; Returns: Json }
      redeem_reward: { Args: { _customer_id: string }; Returns: Json }
      salon_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      uncredit_stamps: {
        Args: { _customer_id: string; _n: number; _required: number }
        Returns: undefined
      }
      undo_last_action: { Args: { _customer_id: string }; Returns: Json }
      unmark_reminded: { Args: { _customer_id: string }; Returns: Json }
    }
    Enums: {
      app_role: "admin"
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
      app_role: ["admin"],
    },
  },
} as const
