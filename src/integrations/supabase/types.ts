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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ai_gateway_runs: {
        Row: {
          agent: string
          attempts: number
          created_at: string
          duration_ms: number
          endpoint: string
          failure_class: string | null
          http_status: number | null
          id: string
          input_tokens: number | null
          model: string
          output_tokens: number | null
          provider: string
          run_id: string | null
          status: string
          total_tokens: number | null
        }
        Insert: {
          agent: string
          attempts?: number
          created_at?: string
          duration_ms?: number
          endpoint: string
          failure_class?: string | null
          http_status?: number | null
          id?: string
          input_tokens?: number | null
          model: string
          output_tokens?: number | null
          provider: string
          run_id?: string | null
          status: string
          total_tokens?: number | null
        }
        Update: {
          agent?: string
          attempts?: number
          created_at?: string
          duration_ms?: number
          endpoint?: string
          failure_class?: string | null
          http_status?: number | null
          id?: string
          input_tokens?: number | null
          model?: string
          output_tokens?: number | null
          provider?: string
          run_id?: string | null
          status?: string
          total_tokens?: number | null
        }
        Relationships: []
      }
      ai_gateway_status: {
        Row: {
          endpoint: string
          http_status: number | null
          last_failure_at: string | null
          last_run_id: string | null
          last_success_at: string | null
          model: string
          provider: string
          safe_message: string | null
          status: string
          updated_at: string
        }
        Insert: {
          endpoint: string
          http_status?: number | null
          last_failure_at?: string | null
          last_run_id?: string | null
          last_success_at?: string | null
          model: string
          provider: string
          safe_message?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          endpoint?: string
          http_status?: number | null
          last_failure_at?: string | null
          last_run_id?: string | null
          last_success_at?: string | null
          model?: string
          provider?: string
          safe_message?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      alerts: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          risk_level: string
          scan_id: string | null
          source: string
          summary: string
          title: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          risk_level: string
          scan_id?: string | null
          source: string
          summary: string
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          risk_level?: string
          scan_id?: string | null
          source?: string
          summary?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alerts_scan_id_fkey"
            columns: ["scan_id"]
            isOneToOne: false
            referencedRelation: "scans"
            referencedColumns: ["id"]
          },
        ]
      }
      background_events: {
        Row: {
          action: string | null
          content_hash: string | null
          created_at: string
          deep_analysis: boolean
          event_type: string
          id: string
          result: string
          risk_level: string | null
          scan_id: string | null
          source: string | null
          user_id: string
        }
        Insert: {
          action?: string | null
          content_hash?: string | null
          created_at?: string
          deep_analysis?: boolean
          event_type: string
          id?: string
          result?: string
          risk_level?: string | null
          scan_id?: string | null
          source?: string | null
          user_id: string
        }
        Update: {
          action?: string | null
          content_hash?: string | null
          created_at?: string
          deep_analysis?: boolean
          event_type?: string
          id?: string
          result?: string
          risk_level?: string | null
          scan_id?: string | null
          source?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "background_events_scan_id_fkey"
            columns: ["scan_id"]
            isOneToOne: false
            referencedRelation: "scans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "background_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      embeddings: {
        Row: {
          chunk_index: number
          content: string
          created_at: string
          embedding: string | null
          id: string
          knowledge_id: string | null
        }
        Insert: {
          chunk_index?: number
          content: string
          created_at?: string
          embedding?: string | null
          id?: string
          knowledge_id?: string | null
        }
        Update: {
          chunk_index?: number
          content?: string
          created_at?: string
          embedding?: string | null
          id?: string
          knowledge_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "embeddings_knowledge_id_fkey"
            columns: ["knowledge_id"]
            isOneToOne: false
            referencedRelation: "knowledge_base"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_base: {
        Row: {
          attacker_behavior: string | null
          category: string
          created_at: string
          description: string
          embedding: string | null
          embedding_model: string | null
          example: string | null
          examples: string[]
          id: string
          indicators: string[]
          recommendations: string[]
          scam_type: string | null
          slug: string
          source: string | null
          source_url: string | null
          title: string
          updated_at: string
          verified: boolean
          warning_signs: string[]
        }
        Insert: {
          attacker_behavior?: string | null
          category: string
          created_at?: string
          description: string
          embedding?: string | null
          embedding_model?: string | null
          example?: string | null
          examples?: string[]
          id?: string
          indicators?: string[]
          recommendations?: string[]
          scam_type?: string | null
          slug: string
          source?: string | null
          source_url?: string | null
          title: string
          updated_at?: string
          verified?: boolean
          warning_signs?: string[]
        }
        Update: {
          attacker_behavior?: string | null
          category?: string
          created_at?: string
          description?: string
          embedding?: string | null
          embedding_model?: string | null
          example?: string | null
          examples?: string[]
          id?: string
          indicators?: string[]
          recommendations?: string[]
          scam_type?: string | null
          slug?: string
          source?: string | null
          source_url?: string | null
          title?: string
          updated_at?: string
          verified?: boolean
          warning_signs?: string[]
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          notification_prefs: Json
          onboarded: boolean
          protection: Json
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          notification_prefs?: Json
          onboarded?: boolean
          protection?: Json
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          notification_prefs?: Json
          onboarded?: boolean
          protection?: Json
        }
        Relationships: []
      }
      protection_settings: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          service: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          service: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          service?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "protection_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      report_evidence: {
        Row: {
          created_at: string
          file_name: string | null
          id: string
          kind: string
          mime_type: string | null
          note: string | null
          report_id: string
          size_bytes: number | null
          storage_path: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          file_name?: string | null
          id?: string
          kind?: string
          mime_type?: string | null
          note?: string | null
          report_id: string
          size_bytes?: number | null
          storage_path?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          file_name?: string | null
          id?: string
          kind?: string
          mime_type?: string | null
          note?: string | null
          report_id?: string
          size_bytes?: number | null
          storage_path?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_evidence_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          amount: number | null
          category: string
          created_at: string
          description: string
          id: string
          reference: string
          status: string
          target: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          amount?: number | null
          category: string
          created_at?: string
          description: string
          id?: string
          reference?: string
          status?: string
          target?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number | null
          category?: string
          created_at?: string
          description?: string
          id?: string
          reference?: string
          status?: string
          target?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      scan_agents: {
        Row: {
          agent: string
          created_at: string
          findings: Json
          id: string
          scan_id: string
          score: number | null
          status: string
          summary: string | null
          user_id: string
        }
        Insert: {
          agent: string
          created_at?: string
          findings?: Json
          id?: string
          scan_id: string
          score?: number | null
          status?: string
          summary?: string | null
          user_id: string
        }
        Update: {
          agent?: string
          created_at?: string
          findings?: Json
          id?: string
          scan_id?: string
          score?: number | null
          status?: string
          summary?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scan_agents_scan_id_fkey"
            columns: ["scan_id"]
            isOneToOne: false
            referencedRelation: "scans"
            referencedColumns: ["id"]
          },
        ]
      }
      scan_evidence: {
        Row: {
          created_at: string
          data: Json
          detail: string | null
          id: string
          kind: string
          label: string
          scan_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          data?: Json
          detail?: string | null
          id?: string
          kind: string
          label: string
          scan_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: Json
          detail?: string | null
          id?: string
          kind?: string
          label?: string
          scan_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scan_evidence_scan_id_fkey"
            columns: ["scan_id"]
            isOneToOne: false
            referencedRelation: "scans"
            referencedColumns: ["id"]
          },
        ]
      }
      scans: {
        Row: {
          confidence: number
          created_at: string
          id: string
          input: string
          result: Json
          risk_level: string
          risk_score: number
          scan_type: string
          threat_category: string
          user_id: string
        }
        Insert: {
          confidence: number
          created_at?: string
          id?: string
          input: string
          result: Json
          risk_level: string
          risk_score: number
          scan_type: string
          threat_category: string
          user_id: string
        }
        Update: {
          confidence?: number
          created_at?: string
          id?: string
          input?: string
          result?: Json
          risk_level?: string
          risk_score?: number
          scan_type?: string
          threat_category?: string
          user_id?: string
        }
        Relationships: []
      }
      threat_indicators: {
        Row: {
          created_at: string
          details: Json
          expires_at: string | null
          id: string
          indicator_type: string
          source: string
          value: string
          verdict: string
        }
        Insert: {
          created_at?: string
          details?: Json
          expires_at?: string | null
          id?: string
          indicator_type: string
          source: string
          value: string
          verdict?: string
        }
        Update: {
          created_at?: string
          details?: Json
          expires_at?: string | null
          id?: string
          indicator_type?: string
          source?: string
          value?: string
          verdict?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      match_knowledge: {
        Args: { match_count?: number; query_embedding: string }
        Returns: {
          content: string
          knowledge_id: string
          similarity: number
        }[]
      }
      match_knowledge_base: {
        Args: {
          match_count?: number
          min_similarity?: number
          query_embedding: string
        }
        Returns: {
          description: string
          id: string
          recommendations: string[]
          scam_type: string
          similarity: number
          slug: string
          source: string
          source_url: string
          title: string
          verified: boolean
          warning_signs: string[]
        }[]
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
