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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      account_email_change_requests: {
        Row: {
          applying_at: string | null
          cancelled_at: string | null
          completed_at: string | null
          created_at: string
          deliverable: boolean
          expires_at: string
          id: string
          new_confirmed_at: string | null
          new_email: string
          new_hash: string
          old_confirmed_at: string | null
          old_email: string
          old_no_hash: string
          old_yes_hash: string
          rejected_at: string | null
          status: string
          user_id: string
          _account_email_change_follow_links: undefined | null
        }
        ComputedFields: "_account_email_change_follow_links"
        Insert: {
          applying_at?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          deliverable?: boolean
          expires_at?: string
          id?: string
          new_confirmed_at?: string | null
          new_email: string
          new_hash: string
          old_confirmed_at?: string | null
          old_email: string
          old_no_hash: string
          old_yes_hash: string
          rejected_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          applying_at?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          deliverable?: boolean
          expires_at?: string
          id?: string
          new_confirmed_at?: string | null
          new_email?: string
          new_hash?: string
          old_confirmed_at?: string | null
          old_email?: string
          old_no_hash?: string
          old_yes_hash?: string
          rejected_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      address_functions: {
        Row: {
          address_id: string
          company_id: string | null
          created_at: string
          customer_record_id: string | null
          function: Database["public"]["Enums"]["address_function"]
          id: string
          is_default: boolean
          supplier_record_id: string | null
        }
        ComputedFields: never
        Insert: {
          address_id: string
          company_id?: string | null
          created_at?: string
          customer_record_id?: string | null
          function: Database["public"]["Enums"]["address_function"]
          id?: string
          is_default?: boolean
          supplier_record_id?: string | null
        }
        Update: {
          address_id?: string
          company_id?: string | null
          created_at?: string
          customer_record_id?: string | null
          function?: Database["public"]["Enums"]["address_function"]
          id?: string
          is_default?: boolean
          supplier_record_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "address_functions_address_id_fkey"
            columns: ["address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "address_functions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "address_functions_customer_record_id_fkey"
            columns: ["customer_record_id"]
            isOneToOne: false
            referencedRelation: "customer_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "address_functions_supplier_record_id_fkey"
            columns: ["supplier_record_id"]
            isOneToOne: false
            referencedRelation: "supplier_records"
            referencedColumns: ["id"]
          },
        ]
      }
      addresses: {
        Row: {
          address_line: string | null
          city: string | null
          company_id: string | null
          contact_name: string | null
          country: string
          created_at: string
          created_by: string | null
          customer_record_id: string | null
          id: string
          label: string
          notes: string | null
          phone: string | null
          postal_code: string | null
          province: string | null
          status: Database["public"]["Enums"]["entity_status"]
          street_number: string | null
          supplier_record_id: string | null
          updated_at: string
          visible_to_partners: boolean
        }
        ComputedFields: never
        Insert: {
          address_line?: string | null
          city?: string | null
          company_id?: string | null
          contact_name?: string | null
          country?: string
          created_at?: string
          created_by?: string | null
          customer_record_id?: string | null
          id?: string
          label: string
          notes?: string | null
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          street_number?: string | null
          supplier_record_id?: string | null
          updated_at?: string
          visible_to_partners?: boolean
        }
        Update: {
          address_line?: string | null
          city?: string | null
          company_id?: string | null
          contact_name?: string | null
          country?: string
          created_at?: string
          created_by?: string | null
          customer_record_id?: string | null
          id?: string
          label?: string
          notes?: string | null
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          street_number?: string | null
          supplier_record_id?: string | null
          updated_at?: string
          visible_to_partners?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "addresses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "addresses_customer_record_id_fkey"
            columns: ["customer_record_id"]
            isOneToOne: false
            referencedRelation: "customer_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "addresses_supplier_record_id_fkey"
            columns: ["supplier_record_id"]
            isOneToOne: false
            referencedRelation: "supplier_records"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_events: {
        Row: {
          action: string
          actor_user_id: string | null
          company_id: string | null
          created_at: string
          detail: Json | null
          entity_id: string | null
          entity_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          company_id?: string | null
          created_at?: string
          detail?: Json | null
          entity_id?: string | null
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          company_id?: string | null
          created_at?: string
          detail?: Json | null
          entity_id?: string | null
          entity_type?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      buyer_product_favorites: {
        Row: {
          buyer_company_id: string
          created_at: string
          created_by: string | null
          id: string
          product_id: string
          seller_company_id: string
        }
        ComputedFields: never
        Insert: {
          buyer_company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          product_id: string
          seller_company_id: string
        }
        Update: {
          buyer_company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          product_id?: string
          seller_company_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "buyer_product_favorites_buyer_company_id_fkey"
            columns: ["buyer_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buyer_product_favorites_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buyer_product_favorites_seller_company_id_fkey"
            columns: ["seller_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      collaborator_invitation_secrets: {
        Row: {
          created_at: string
          invitation_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          invitation_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          invitation_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "collaborator_invitation_secrets_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: true
            referencedRelation: "collaborator_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      collaborator_invitation_sends: {
        Row: {
          company_id: string
          completed_at: string | null
          email_status: string
          error_code: string | null
          id: string
          invitation_id: string
          kind: string
          requested_at: string
          requested_by: string
          send_token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          completed_at?: string | null
          email_status?: string
          error_code?: string | null
          id?: string
          invitation_id: string
          kind: string
          requested_at?: string
          requested_by: string
          send_token_hash?: string | null
        }
        Update: {
          company_id?: string
          completed_at?: string | null
          email_status?: string
          error_code?: string | null
          id?: string
          invitation_id?: string
          kind?: string
          requested_at?: string
          requested_by?: string
          send_token_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "collaborator_invitation_sends_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaborator_invitation_sends_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "collaborator_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      collaborator_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          accepted_member_id: string | null
          company_id: string
          created_at: string
          email: string
          email_normalized: string
          expires_at: string
          first_name: string
          id: string
          invited_by: string
          invited_by_member_id: string
          last_name: string
          last_sent_at: string
          resend_count: number
          revoked_at: string | null
          revoked_by: string | null
          roles: Database["public"]["Enums"]["app_role"][]
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          accepted_member_id?: string | null
          company_id: string
          created_at?: string
          email: string
          email_normalized: string
          expires_at: string
          first_name: string
          id?: string
          invited_by: string
          invited_by_member_id: string
          last_name: string
          last_sent_at?: string
          resend_count?: number
          revoked_at?: string | null
          revoked_by?: string | null
          roles: Database["public"]["Enums"]["app_role"][]
          status?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          accepted_member_id?: string | null
          company_id?: string
          created_at?: string
          email?: string
          email_normalized?: string
          expires_at?: string
          first_name?: string
          id?: string
          invited_by?: string
          invited_by_member_id?: string
          last_name?: string
          last_sent_at?: string
          resend_count?: number
          revoked_at?: string | null
          revoked_by?: string | null
          roles?: Database["public"]["Enums"]["app_role"][]
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "collaborator_invitations_accepted_member_id_fkey"
            columns: ["accepted_member_id"]
            isOneToOne: false
            referencedRelation: "company_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaborator_invitations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaborator_invitations_invited_by_member_id_fkey"
            columns: ["invited_by_member_id"]
            isOneToOne: false
            referencedRelation: "company_members"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          address_line: string | null
          brand_primary_color: string | null
          brand_secondary_color: string | null
          can_buy: boolean
          can_sell: boolean
          city: string | null
          country: string
          created_at: string
          created_by: string | null
          delivery_address_line: string | null
          delivery_city: string | null
          delivery_notes: string | null
          delivery_postal_code: string | null
          delivery_province: string | null
          email: string | null
          id: string
          is_discoverable: boolean
          legal_name: string
          logo_url: string | null
          phone: string | null
          postal_code: string | null
          province: string | null
          status: Database["public"]["Enums"]["entity_status"]
          tax_code: string | null
          updated_at: string
          vat_normalized: string | null
          vat_number: string | null
        }
        ComputedFields: never
        Insert: {
          address_line?: string | null
          brand_primary_color?: string | null
          brand_secondary_color?: string | null
          can_buy?: boolean
          can_sell?: boolean
          city?: string | null
          country?: string
          created_at?: string
          created_by?: string | null
          delivery_address_line?: string | null
          delivery_city?: string | null
          delivery_notes?: string | null
          delivery_postal_code?: string | null
          delivery_province?: string | null
          email?: string | null
          id?: string
          is_discoverable?: boolean
          legal_name: string
          logo_url?: string | null
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          tax_code?: string | null
          updated_at?: string
          vat_normalized?: string | null
          vat_number?: string | null
        }
        Update: {
          address_line?: string | null
          brand_primary_color?: string | null
          brand_secondary_color?: string | null
          can_buy?: boolean
          can_sell?: boolean
          city?: string | null
          country?: string
          created_at?: string
          created_by?: string | null
          delivery_address_line?: string | null
          delivery_city?: string | null
          delivery_notes?: string | null
          delivery_postal_code?: string | null
          delivery_province?: string | null
          email?: string | null
          id?: string
          is_discoverable?: boolean
          legal_name?: string
          logo_url?: string | null
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          tax_code?: string | null
          updated_at?: string
          vat_normalized?: string | null
          vat_number?: string | null
        }
        Relationships: []
      }
      company_card_order: {
        Row: {
          company_id: string
          mode: string
          product_ids: string[]
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          mode?: string
          product_ids?: string[]
          updated_at?: string
          version?: number
        }
        Update: {
          company_id?: string
          mode?: string
          product_ids?: string[]
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "company_card_order_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_collaboration_events: {
        Row: {
          action: string
          actor_kind: string
          actor_user_id: string | null
          after_state: Json | null
          before_state: Json | null
          company_id: string
          created_at: string
          id: string
          subject_member_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_kind: string
          actor_user_id?: string | null
          after_state?: Json | null
          before_state?: Json | null
          company_id: string
          created_at?: string
          id?: string
          subject_member_id?: string | null
        }
        Update: {
          action?: string
          actor_kind?: string
          actor_user_id?: string | null
          after_state?: Json | null
          before_state?: Json | null
          company_id?: string
          created_at?: string
          id?: string
          subject_member_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_collaboration_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_collaboration_events_subject_member_id_fkey"
            columns: ["subject_member_id"]
            isOneToOne: false
            referencedRelation: "company_members"
            referencedColumns: ["id"]
          },
        ]
      }
      company_delivery_places: {
        Row: {
          company_id: string
          created_at: string
          created_by: string
          id: string
          supplier_record_id: string | null
          text: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string
          id?: string
          supplier_record_id?: string | null
          text: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string
          id?: string
          supplier_record_id?: string | null
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_delivery_places_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_delivery_places_supplier_record_id_fkey"
            columns: ["supplier_record_id"]
            isOneToOne: false
            referencedRelation: "supplier_records"
            referencedColumns: ["id"]
          },
        ]
      }
      company_features: {
        Row: {
          company_id: string
          enabled: boolean
          enabled_at: string | null
          enabled_by: string | null
          feature_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          enabled?: boolean
          enabled_at?: string | null
          enabled_by?: string | null
          feature_key: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          enabled?: boolean
          enabled_at?: string | null
          enabled_by?: string | null
          feature_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_features_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_invitations: {
        Row: {
          created_at: string
          customer_record_id: string | null
          decided_at: string | null
          email: string | null
          email_normalized: string | null
          expires_at: string
          id: string
          invite_code: string | null
          invited_by: string | null
          is_free_invite: boolean
          price_list_number: number | null
          relation_id: string | null
          resend_count: number
          seller_company_id: string
          sent_at: string
          status: Database["public"]["Enums"]["invitation_status"]
          token_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_record_id?: string | null
          decided_at?: string | null
          email?: string | null
          email_normalized?: string | null
          expires_at: string
          id?: string
          invite_code?: string | null
          invited_by?: string | null
          is_free_invite?: boolean
          price_list_number?: number | null
          relation_id?: string | null
          resend_count?: number
          seller_company_id: string
          sent_at?: string
          status?: Database["public"]["Enums"]["invitation_status"]
          token_hash: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_record_id?: string | null
          decided_at?: string | null
          email?: string | null
          email_normalized?: string | null
          expires_at?: string
          id?: string
          invite_code?: string | null
          invited_by?: string | null
          is_free_invite?: boolean
          price_list_number?: number | null
          relation_id?: string | null
          resend_count?: number
          seller_company_id?: string
          sent_at?: string
          status?: Database["public"]["Enums"]["invitation_status"]
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_invitations_customer_record_id_fkey"
            columns: ["customer_record_id"]
            isOneToOne: false
            referencedRelation: "customer_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_invitations_relation_id_fkey"
            columns: ["relation_id"]
            isOneToOne: false
            referencedRelation: "supplier_customer_relations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_invitations_seller_company_id_fkey"
            columns: ["seller_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_member_roles: {
        Row: {
          company_id: string
          created_at: string
          id: string
          member_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          member_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          member_id?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "company_member_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_member_roles_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "company_members"
            referencedColumns: ["id"]
          },
        ]
      }
      company_members: {
        Row: {
          company_id: string
          created_at: string
          id: string
          invited_by: string | null
          status: Database["public"]["Enums"]["entity_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          invited_by?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          invited_by?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_members_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_operational_schedules: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          enabled: boolean
          friday: boolean
          id: string
          monday: boolean
          override_date: string | null
          override_time: string | null
          reminder_time: string | null
          saturday: boolean
          schedule_type: string
          sunday: boolean
          thursday: boolean
          tuesday: boolean
          updated_at: string
          wednesday: boolean
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          friday?: boolean
          id?: string
          monday?: boolean
          override_date?: string | null
          override_time?: string | null
          reminder_time?: string | null
          saturday?: boolean
          schedule_type: string
          sunday?: boolean
          thursday?: boolean
          tuesday?: boolean
          updated_at?: string
          wednesday?: boolean
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          friday?: boolean
          id?: string
          monday?: boolean
          override_date?: string | null
          override_time?: string | null
          reminder_time?: string | null
          saturday?: boolean
          schedule_type?: string
          sunday?: boolean
          thursday?: boolean
          tuesday?: boolean
          updated_at?: string
          wednesday?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "company_operational_schedules_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_ownerships: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          company_id: string
          owner_member_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          company_id: string
          owner_member_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          company_id?: string
          owner_member_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_ownerships_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_ownerships_owner_member_id_fkey"
            columns: ["owner_member_id"]
            isOneToOne: true
            referencedRelation: "company_members"
            referencedColumns: ["id"]
          },
        ]
      }
      company_product_favorites: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          product_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_product_favorites_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_product_favorites_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      company_product_notes: {
        Row: {
          company_id: string
          note: string
          product_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          note: string
          product_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          note?: string
          product_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_product_notes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_product_notes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      company_product_supplier_favorites: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          product_id: string
          product_supplier_link_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          product_id: string
          product_supplier_link_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          product_id?: string
          product_supplier_link_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_product_supplier_favorites_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_product_supplier_favorites_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cpsf_link_fkey"
            columns: ["product_supplier_link_id", "company_id", "product_id"]
            isOneToOne: false
            referencedRelation: "product_supplier_links"
            referencedColumns: ["id", "company_id", "product_id"]
          },
        ]
      }
      company_scale_keys: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          key_hash: string
          key_prefix: string
          key_salt: string
          last_used_at: string | null
          revoked_at: string | null
          revoked_by: string | null
          scale_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          key_hash: string
          key_prefix: string
          key_salt: string
          last_used_at?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          scale_id: string
          status?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          key_hash?: string
          key_prefix?: string
          key_salt?: string
          last_used_at?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          scale_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_scale_keys_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_scale_keys_scale_id_fkey"
            columns: ["scale_id"]
            isOneToOne: false
            referencedRelation: "company_scales"
            referencedColumns: ["id"]
          },
        ]
      }
      company_scale_readings: {
        Row: {
          company_id: string
          is_stable: boolean
          received_at: string
          scale_id: string
          status: string
          weight_kg: number | null
          weight_kind: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          is_stable: boolean
          received_at?: string
          scale_id: string
          status: string
          weight_kg?: number | null
          weight_kind: string
        }
        Update: {
          company_id?: string
          is_stable?: boolean
          received_at?: string
          scale_id?: string
          status?: string
          weight_kg?: number | null
          weight_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_scale_readings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_scale_readings_scale_id_fkey"
            columns: ["scale_id"]
            isOneToOne: true
            referencedRelation: "company_scales"
            referencedColumns: ["id"]
          },
        ]
      }
      company_scales: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          is_test: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          is_test?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          is_test?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_scales_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_sell_requests: {
        Row: {
          admin_notified_at: string | null
          company_id: string
          company_notified_at: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          id: string
          origin: string
          requested_by: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notified_at?: string | null
          company_id: string
          company_notified_at?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          id?: string
          origin?: string
          requested_by: string
          status?: string
          updated_at?: string
        }
        Update: {
          admin_notified_at?: string | null
          company_id?: string
          company_notified_at?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          id?: string
          origin?: string
          requested_by?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_sell_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_settings: {
        Row: {
          company_id: string
          created_at: string
          default_delivery_address_id: string | null
          default_delivery_day: string
          default_delivery_time_from: string | null
          default_delivery_time_to: string | null
          default_price_list_number: number | null
          delivery_window_hours: number | null
          display_name: string
          notes: string | null
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          default_delivery_address_id?: string | null
          default_delivery_day?: string
          default_delivery_time_from?: string | null
          default_delivery_time_to?: string | null
          default_price_list_number?: number | null
          delivery_window_hours?: number | null
          display_name: string
          notes?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          default_delivery_address_id?: string | null
          default_delivery_day?: string
          default_delivery_time_from?: string | null
          default_delivery_time_to?: string | null
          default_price_list_number?: number | null
          delivery_window_hours?: number | null
          display_name?: string
          notes?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_settings_default_delivery_address_id_fkey"
            columns: ["default_delivery_address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
        ]
      }
      company_tares: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          name: string
          sort_order: number
          updated_at: string
          weight_kg: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          updated_at?: string
          weight_kg: number
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
          weight_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "company_tares_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_destinations: {
        Row: {
          address_id: string | null
          buyer_address_id: string | null
          buyer_company_id: string | null
          contact_name: string | null
          created_at: string
          created_by: string | null
          customer_record_id: string | null
          danea_reference: string | null
          function: Database["public"]["Enums"]["address_function"]
          id: string
          internal_code: string | null
          is_default: boolean
          is_head_office: boolean
          label: string
          notes: string | null
          phone: string | null
          seller_company_id: string | null
          separate_documents: boolean
          status: Database["public"]["Enums"]["entity_status"]
          supplier_record_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_id?: string | null
          buyer_address_id?: string | null
          buyer_company_id?: string | null
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          customer_record_id?: string | null
          danea_reference?: string | null
          function?: Database["public"]["Enums"]["address_function"]
          id?: string
          internal_code?: string | null
          is_default?: boolean
          is_head_office?: boolean
          label: string
          notes?: string | null
          phone?: string | null
          seller_company_id?: string | null
          separate_documents?: boolean
          status?: Database["public"]["Enums"]["entity_status"]
          supplier_record_id?: string | null
          updated_at?: string
        }
        Update: {
          address_id?: string | null
          buyer_address_id?: string | null
          buyer_company_id?: string | null
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          customer_record_id?: string | null
          danea_reference?: string | null
          function?: Database["public"]["Enums"]["address_function"]
          id?: string
          internal_code?: string | null
          is_default?: boolean
          is_head_office?: boolean
          label?: string
          notes?: string | null
          phone?: string | null
          seller_company_id?: string | null
          separate_documents?: boolean
          status?: Database["public"]["Enums"]["entity_status"]
          supplier_record_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_destinations_address_id_fkey"
            columns: ["address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_destinations_buyer_address_id_fkey"
            columns: ["buyer_address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_destinations_buyer_company_id_fkey"
            columns: ["buyer_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_destinations_customer_record_id_fkey"
            columns: ["customer_record_id"]
            isOneToOne: false
            referencedRelation: "customer_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_destinations_seller_company_id_fkey"
            columns: ["seller_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_destinations_supplier_record_id_fkey"
            columns: ["supplier_record_id"]
            isOneToOne: false
            referencedRelation: "supplier_records"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_link_access_secrets: {
        Row: {
          invitation_token: string
          item_id: string
        }
        ComputedFields: never
        Insert: {
          invitation_token: string
          item_id: string
        }
        Update: {
          invitation_token?: string
          item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_link_access_secrets_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "customer_link_request_items"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_link_group_members: {
        Row: {
          added_by: string | null
          created_at: string
          customer_record_id: string
          group_id: string
          seller_company_id: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          created_at?: string
          customer_record_id: string
          group_id: string
          seller_company_id: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          customer_record_id?: string
          group_id?: string
          seller_company_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_link_group_members_customer_record_id_fkey"
            columns: ["customer_record_id"]
            isOneToOne: true
            referencedRelation: "customer_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_link_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "customer_link_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_link_group_members_seller_company_id_fkey"
            columns: ["seller_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_link_groups: {
        Row: {
          color: string
          created_at: string
          created_by: string | null
          id: string
          owner_email: string
          seller_company_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color: string
          created_at?: string
          created_by?: string | null
          id?: string
          owner_email: string
          seller_company_id: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          created_by?: string | null
          id?: string
          owner_email?: string
          seller_company_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_link_groups_seller_company_id_fkey"
            columns: ["seller_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_link_request_access_secrets: {
        Row: {
          created_at: string
          request_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          request_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          request_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_link_request_access_secrets_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "customer_link_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_link_request_items: {
        Row: {
          buyer_company_id: string | null
          customer_record_id: string
          decided_by: string | null
          id: string
          legal_name: string
          reason: string | null
          request_id: string
          seller_company_id: string
          state: string
          updated_at: string
          vat_number: string | null
        }
        ComputedFields: never
        Insert: {
          buyer_company_id?: string | null
          customer_record_id: string
          decided_by?: string | null
          id?: string
          legal_name: string
          reason?: string | null
          request_id: string
          seller_company_id: string
          state?: string
          updated_at?: string
          vat_number?: string | null
        }
        Update: {
          buyer_company_id?: string | null
          customer_record_id?: string
          decided_by?: string | null
          id?: string
          legal_name?: string
          reason?: string | null
          request_id?: string
          seller_company_id?: string
          state?: string
          updated_at?: string
          vat_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_link_request_items_buyer_company_id_fkey"
            columns: ["buyer_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_link_request_items_customer_record_id_fkey"
            columns: ["customer_record_id"]
            isOneToOne: false
            referencedRelation: "customer_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_link_request_items_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "customer_link_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_link_request_items_seller_company_id_fkey"
            columns: ["seller_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_link_requests: {
        Row: {
          created_at: string
          created_by: string
          email_state: string
          expires_at: string
          id: string
          owner_email: string
          seller_company_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          email_state?: string
          expires_at?: string
          id?: string
          owner_email: string
          seller_company_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          email_state?: string
          expires_at?: string
          id?: string
          owner_email?: string
          seller_company_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_link_requests_seller_company_id_fkey"
            columns: ["seller_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_product_unit_preferences: {
        Row: {
          buyer_company_id: string
          created_at: string
          created_by: string | null
          id: string
          product_id: string
          product_sale_unit_id: string
          seller_company_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buyer_company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          product_id: string
          product_sale_unit_id: string
          seller_company_id: string
          updated_at?: string
        }
        Update: {
          buyer_company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          product_id?: string
          product_sale_unit_id?: string
          seller_company_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_product_unit_preferences_buyer_company_id_fkey"
            columns: ["buyer_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_product_unit_preferences_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_product_unit_preferences_product_sale_unit_id_fkey"
            columns: ["product_sale_unit_id"]
            isOneToOne: false
            referencedRelation: "product_sale_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_product_unit_preferences_seller_company_id_fkey"
            columns: ["seller_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_record_proposed_updates: {
        Row: {
          created_at: string
          current_value: string | null
          customer_record_id: string
          decided_at: string | null
          decided_by: string | null
          field_name: string
          id: string
          proposed_by: string | null
          proposed_value: string | null
          seller_company_id: string
          source: string
          status: Database["public"]["Enums"]["proposed_update_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_value?: string | null
          customer_record_id: string
          decided_at?: string | null
          decided_by?: string | null
          field_name: string
          id?: string
          proposed_by?: string | null
          proposed_value?: string | null
          seller_company_id: string
          source?: string
          status?: Database["public"]["Enums"]["proposed_update_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_value?: string | null
          customer_record_id?: string
          decided_at?: string | null
          decided_by?: string | null
          field_name?: string
          id?: string
          proposed_by?: string | null
          proposed_value?: string | null
          seller_company_id?: string
          source?: string
          status?: Database["public"]["Enums"]["proposed_update_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_record_proposed_updates_customer_record_id_fkey"
            columns: ["customer_record_id"]
            isOneToOne: false
            referencedRelation: "customer_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_record_proposed_updates_seller_company_id_fkey"
            columns: ["seller_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_records: {
        Row: {
          address_line: string | null
          agent: string | null
          archive_id: string | null
          assigned_price_list_number: number | null
          bank: string | null
          city: string | null
          contact_name: string | null
          country: string | null
          created_at: string
          created_by: string | null
          credit_limit: string | null
          danea_extra: Json | null
          delivery_address_line: string | null
          delivery_city: string | null
          delivery_notes: string | null
          delivery_postal_code: string | null
          delivery_province: string | null
          discounts: string | null
          email: string | null
          fax: string | null
          id: string
          internal_reference: string | null
          legal_name: string
          notes: string | null
          our_bank: string | null
          payment_terms: string | null
          pec: string | null
          phone: string | null
          postal_code: string | null
          province: string | null
          region: string | null
          sdi_admin_reference: string | null
          sdi_code: string | null
          seller_company_id: string
          status: Database["public"]["Enums"]["entity_status"]
          tax_code: string | null
          updated_at: string
          vat_normalized: string | null
          vat_number: string | null
        }
        ComputedFields: never
        Insert: {
          address_line?: string | null
          agent?: string | null
          archive_id?: string | null
          assigned_price_list_number?: number | null
          bank?: string | null
          city?: string | null
          contact_name?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          credit_limit?: string | null
          danea_extra?: Json | null
          delivery_address_line?: string | null
          delivery_city?: string | null
          delivery_notes?: string | null
          delivery_postal_code?: string | null
          delivery_province?: string | null
          discounts?: string | null
          email?: string | null
          fax?: string | null
          id?: string
          internal_reference?: string | null
          legal_name: string
          notes?: string | null
          our_bank?: string | null
          payment_terms?: string | null
          pec?: string | null
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          region?: string | null
          sdi_admin_reference?: string | null
          sdi_code?: string | null
          seller_company_id: string
          status?: Database["public"]["Enums"]["entity_status"]
          tax_code?: string | null
          updated_at?: string
          vat_normalized?: string | null
          vat_number?: string | null
        }
        Update: {
          address_line?: string | null
          agent?: string | null
          archive_id?: string | null
          assigned_price_list_number?: number | null
          bank?: string | null
          city?: string | null
          contact_name?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          credit_limit?: string | null
          danea_extra?: Json | null
          delivery_address_line?: string | null
          delivery_city?: string | null
          delivery_notes?: string | null
          delivery_postal_code?: string | null
          delivery_province?: string | null
          discounts?: string | null
          email?: string | null
          fax?: string | null
          id?: string
          internal_reference?: string | null
          legal_name?: string
          notes?: string | null
          our_bank?: string | null
          payment_terms?: string | null
          pec?: string | null
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          region?: string | null
          sdi_admin_reference?: string | null
          sdi_code?: string | null
          seller_company_id?: string
          status?: Database["public"]["Enums"]["entity_status"]
          tax_code?: string | null
          updated_at?: string
          vat_normalized?: string | null
          vat_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_records_archive_id_fkey"
            columns: ["archive_id"]
            isOneToOne: false
            referencedRelation: "danea_archives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_records_seller_company_id_fkey"
            columns: ["seller_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      danea_archives: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          is_default: boolean
          is_internal: boolean
          name: string
          notes: string | null
          status: Database["public"]["Enums"]["entity_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_default?: boolean
          is_internal?: boolean
          name: string
          notes?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_default?: boolean
          is_internal?: boolean
          name?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "danea_archives_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      danea_auth_failures: {
        Row: {
          attempted_username: string | null
          created_at: string
          id: string
          reason: string
          remote_hint: string | null
        }
        ComputedFields: never
        Insert: {
          attempted_username?: string | null
          created_at?: string
          id?: string
          reason: string
          remote_hint?: string | null
        }
        Update: {
          attempted_username?: string | null
          created_at?: string
          id?: string
          reason?: string
          remote_hint?: string | null
        }
        Relationships: []
      }
      danea_manual_order_exports: {
        Row: {
          actor_user_id: string
          company_id: string
          created_at: string
          excluded: NonNullable<Json>
          id: string
          incomplete_order_ids: string[]
          order_count: number
          order_ids: string[]
          payload_bytes: number | null
          payload_hash: string | null
          price_list_updated_at: string | null
          redownload_order_ids: string[]
          warnings: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_user_id: string
          company_id: string
          created_at?: string
          excluded?: NonNullable<Json>
          id?: string
          incomplete_order_ids?: string[]
          order_count?: number
          order_ids?: string[]
          payload_bytes?: number | null
          payload_hash?: string | null
          price_list_updated_at?: string | null
          redownload_order_ids?: string[]
          warnings?: NonNullable<Json>
        }
        Update: {
          actor_user_id?: string
          company_id?: string
          created_at?: string
          excluded?: NonNullable<Json>
          id?: string
          incomplete_order_ids?: string[]
          order_count?: number
          order_ids?: string[]
          payload_bytes?: number | null
          payload_hash?: string | null
          price_list_updated_at?: string | null
          redownload_order_ids?: string[]
          warnings?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "danea_manual_order_exports_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      danea_order_download_state: {
        Row: {
          actor_user_id: string | null
          company_id: string
          content_signature: string | null
          incomplete: boolean
          kind: string
          last_at: string
          legacy: boolean
          order_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          company_id: string
          content_signature?: string | null
          incomplete?: boolean
          kind: string
          last_at: string
          legacy?: boolean
          order_id: string
          updated_at?: string
        }
        Update: {
          actor_user_id?: string | null
          company_id?: string
          content_signature?: string | null
          incomplete?: boolean
          kind?: string
          last_at?: string
          legacy?: boolean
          order_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "danea_order_download_state_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danea_order_download_state_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      danea_order_export_lines: {
        Row: {
          company_id: string
          created_at: string
          customer_price: number | null
          customer_price_unit_code: string | null
          export_id: string
          id: string
          item_id: string
          line_unit_code: string | null
          list_number: number | null
          list_price: number | null
          order_id: string
          price: number | null
          price_list_updated_at: string | null
          price_unit_code: string | null
          price_unit_id: string | null
          reason: string | null
          seller_product_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          customer_price?: number | null
          customer_price_unit_code?: string | null
          export_id: string
          id?: string
          item_id: string
          line_unit_code?: string | null
          list_number?: number | null
          list_price?: number | null
          order_id: string
          price?: number | null
          price_list_updated_at?: string | null
          price_unit_code?: string | null
          price_unit_id?: string | null
          reason?: string | null
          seller_product_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          customer_price?: number | null
          customer_price_unit_code?: string | null
          export_id?: string
          id?: string
          item_id?: string
          line_unit_code?: string | null
          list_number?: number | null
          list_price?: number | null
          order_id?: string
          price?: number | null
          price_list_updated_at?: string | null
          price_unit_code?: string | null
          price_unit_id?: string | null
          reason?: string | null
          seller_product_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "danea_order_export_lines_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danea_order_export_lines_export_id_fkey"
            columns: ["export_id"]
            isOneToOne: false
            referencedRelation: "danea_order_exports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danea_order_export_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danea_order_export_lines_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      danea_order_export_prepared_lines: {
        Row: {
          added_line_id: string | null
          company_id: string
          created_at: string
          customer_price: number | null
          customer_price_unit_code: string | null
          export_id: string | null
          id: string
          item_id: string | null
          line_unit_code: string | null
          list_number: number | null
          list_price: number | null
          manual_export_id: string | null
          order_id: string
          price: number | null
          price_list_updated_at: string | null
          price_unit_code: string | null
          price_unit_id: string | null
          quantity: number | null
          reason: string | null
          reused: boolean
          seller_product_id: string | null
        }
        ComputedFields: never
        Insert: {
          added_line_id?: string | null
          company_id: string
          created_at?: string
          customer_price?: number | null
          customer_price_unit_code?: string | null
          export_id?: string | null
          id?: string
          item_id?: string | null
          line_unit_code?: string | null
          list_number?: number | null
          list_price?: number | null
          manual_export_id?: string | null
          order_id: string
          price?: number | null
          price_list_updated_at?: string | null
          price_unit_code?: string | null
          price_unit_id?: string | null
          quantity?: number | null
          reason?: string | null
          reused?: boolean
          seller_product_id?: string | null
        }
        Update: {
          added_line_id?: string | null
          company_id?: string
          created_at?: string
          customer_price?: number | null
          customer_price_unit_code?: string | null
          export_id?: string | null
          id?: string
          item_id?: string | null
          line_unit_code?: string | null
          list_number?: number | null
          list_price?: number | null
          manual_export_id?: string | null
          order_id?: string
          price?: number | null
          price_list_updated_at?: string | null
          price_unit_code?: string | null
          price_unit_id?: string | null
          quantity?: number | null
          reason?: string | null
          reused?: boolean
          seller_product_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "danea_order_export_prepared_lines_added_line_id_fkey"
            columns: ["added_line_id"]
            isOneToOne: false
            referencedRelation: "order_preparation_added_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danea_order_export_prepared_lines_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danea_order_export_prepared_lines_export_id_fkey"
            columns: ["export_id"]
            isOneToOne: false
            referencedRelation: "danea_order_exports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danea_order_export_prepared_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danea_order_export_prepared_lines_manual_export_id_fkey"
            columns: ["manual_export_id"]
            isOneToOne: false
            referencedRelation: "danea_manual_order_exports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danea_order_export_prepared_lines_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      danea_order_exports: {
        Row: {
          archive_id: string
          company_id: string
          created_at: string
          deliveries: NonNullable<Json>
          error_message: string | null
          excluded: NonNullable<Json>
          id: string
          order_count: number
          order_ids: string[]
          outcome: string
          payload_bytes: number | null
          payload_hash: string | null
          price_list_updated_at: string | null
          station_id: string
          warnings: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          archive_id: string
          company_id: string
          created_at?: string
          deliveries?: NonNullable<Json>
          error_message?: string | null
          excluded?: NonNullable<Json>
          id?: string
          order_count?: number
          order_ids?: string[]
          outcome: string
          payload_bytes?: number | null
          payload_hash?: string | null
          price_list_updated_at?: string | null
          station_id: string
          warnings?: NonNullable<Json>
        }
        Update: {
          archive_id?: string
          company_id?: string
          created_at?: string
          deliveries?: NonNullable<Json>
          error_message?: string | null
          excluded?: NonNullable<Json>
          id?: string
          order_count?: number
          order_ids?: string[]
          outcome?: string
          payload_bytes?: number | null
          payload_hash?: string | null
          price_list_updated_at?: string | null
          station_id?: string
          warnings?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "danea_order_exports_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danea_order_exports_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "danea_stations"
            referencedColumns: ["id"]
          },
        ]
      }
      danea_price_lists: {
        Row: {
          archive_id: string
          company_id: string
          created_at: string
          danea_name: string | null
          display_name: string | null
          id: string
          is_active: boolean
          list_number: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archive_id: string
          company_id: string
          created_at?: string
          danea_name?: string | null
          display_name?: string | null
          id?: string
          is_active?: boolean
          list_number: number
          updated_at?: string
        }
        Update: {
          archive_id?: string
          company_id?: string
          created_at?: string
          danea_name?: string | null
          display_name?: string | null
          id?: string
          is_active?: boolean
          list_number?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "danea_price_lists_archive_id_fkey"
            columns: ["archive_id"]
            isOneToOne: false
            referencedRelation: "danea_archives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danea_price_lists_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      danea_stations: {
        Row: {
          allowed_uses: string[]
          archive_id: string
          company_id: string
          created_at: string
          created_by: string | null
          detected_app_version: string | null
          detected_creator: string | null
          detected_default_price: number | null
          detected_image_folder: string | null
          detected_warehouse: string | null
          id: string
          last_auth_at: string | null
          last_auth_outcome: string | null
          last_success_at: string | null
          name: string
          password_hash: string
          password_salt: string
          status: Database["public"]["Enums"]["danea_connection_status"]
          updated_at: string
          username: string
        }
        ComputedFields: never
        Insert: {
          allowed_uses?: string[]
          archive_id: string
          company_id: string
          created_at?: string
          created_by?: string | null
          detected_app_version?: string | null
          detected_creator?: string | null
          detected_default_price?: number | null
          detected_image_folder?: string | null
          detected_warehouse?: string | null
          id?: string
          last_auth_at?: string | null
          last_auth_outcome?: string | null
          last_success_at?: string | null
          name: string
          password_hash: string
          password_salt: string
          status?: Database["public"]["Enums"]["danea_connection_status"]
          updated_at?: string
          username: string
        }
        Update: {
          allowed_uses?: string[]
          archive_id?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          detected_app_version?: string | null
          detected_creator?: string | null
          detected_default_price?: number | null
          detected_image_folder?: string | null
          detected_warehouse?: string | null
          id?: string
          last_auth_at?: string | null
          last_auth_outcome?: string | null
          last_success_at?: string | null
          name?: string
          password_hash?: string
          password_salt?: string
          status?: Database["public"]["Enums"]["danea_connection_status"]
          updated_at?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "danea_stations_archive_id_fkey"
            columns: ["archive_id"]
            isOneToOne: false
            referencedRelation: "danea_archives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danea_stations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      danea_sync_issues: {
        Row: {
          company_id: string
          created_at: string
          field_name: string | null
          id: string
          product_code: string | null
          reason: string
          sync_run_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          field_name?: string | null
          id?: string
          product_code?: string | null
          reason: string
          sync_run_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          field_name?: string | null
          id?: string
          product_code?: string | null
          reason?: string
          sync_run_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "danea_sync_issues_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danea_sync_issues_sync_run_id_fkey"
            columns: ["sync_run_id"]
            isOneToOne: false
            referencedRelation: "danea_sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      danea_sync_runs: {
        Row: {
          app_version: string | null
          archive_id: string
          company_id: string
          created_at: string
          created_count: number
          creator: string | null
          duplicate_payload: boolean
          error_message: string | null
          finished_at: string | null
          id: string
          imported_by: string | null
          mode: Database["public"]["Enums"]["danea_sync_mode"]
          outcome: Database["public"]["Enums"]["danea_sync_outcome"]
          payload_bytes: number | null
          payload_hash: string | null
          price_replace_ms: number | null
          received_count: number
          skipped_count: number
          source: Database["public"]["Enums"]["danea_sync_source"]
          started_at: string
          station_id: string | null
          total_ms: number | null
          unpublished_count: number
          updated_at: string
          updated_count: number
          warehouse: string | null
        }
        ComputedFields: never
        Insert: {
          app_version?: string | null
          archive_id: string
          company_id: string
          created_at?: string
          created_count?: number
          creator?: string | null
          duplicate_payload?: boolean
          error_message?: string | null
          finished_at?: string | null
          id?: string
          imported_by?: string | null
          mode: Database["public"]["Enums"]["danea_sync_mode"]
          outcome?: Database["public"]["Enums"]["danea_sync_outcome"]
          payload_bytes?: number | null
          payload_hash?: string | null
          price_replace_ms?: number | null
          received_count?: number
          skipped_count?: number
          source?: Database["public"]["Enums"]["danea_sync_source"]
          started_at?: string
          station_id?: string | null
          total_ms?: number | null
          unpublished_count?: number
          updated_at?: string
          updated_count?: number
          warehouse?: string | null
        }
        Update: {
          app_version?: string | null
          archive_id?: string
          company_id?: string
          created_at?: string
          created_count?: number
          creator?: string | null
          duplicate_payload?: boolean
          error_message?: string | null
          finished_at?: string | null
          id?: string
          imported_by?: string | null
          mode?: Database["public"]["Enums"]["danea_sync_mode"]
          outcome?: Database["public"]["Enums"]["danea_sync_outcome"]
          payload_bytes?: number | null
          payload_hash?: string | null
          price_replace_ms?: number | null
          received_count?: number
          skipped_count?: number
          source?: Database["public"]["Enums"]["danea_sync_source"]
          started_at?: string
          station_id?: string | null
          total_ms?: number | null
          unpublished_count?: number
          updated_at?: string
          updated_count?: number
          warehouse?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "danea_sync_runs_archive_id_fkey"
            columns: ["archive_id"]
            isOneToOne: false
            referencedRelation: "danea_archives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danea_sync_runs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danea_sync_runs_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "danea_stations"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_auto_close_settings: {
        Row: {
          activated_at: string | null
          seller_company_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          seller_company_id: string
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          seller_company_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_auto_close_settings_seller_company_id_fkey"
            columns: ["seller_company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_purchase_items: {
        Row: {
          active_source_item_id: string | null
          company_id: string
          created_at: string
          direct_purchase_id: string
          id: string
          notes: string | null
          planned_quantity: number | null
          planned_unit_code: string | null
          planned_unit_id: string | null
          price_unit_id: string | null
          product_code: string | null
          product_id: string | null
          product_name: string
          quantity: number | null
          sort_order: number
          source_item_id: string | null
          unit_id: string | null
          unit_price: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_source_item_id?: string | null
          company_id: string
          created_at?: string
          direct_purchase_id: string
          id?: string
          notes?: string | null
          planned_quantity?: number | null
          planned_unit_code?: string | null
          planned_unit_id?: string | null
          price_unit_id?: string | null
          product_code?: string | null
          product_id?: string | null
          product_name: string
          quantity?: number | null
          sort_order?: number
          source_item_id?: string | null
          unit_id?: string | null
          unit_price?: number | null
          updated_at?: string
        }
        Update: {
          active_source_item_id?: string | null
          company_id?: string
          created_at?: string
          direct_purchase_id?: string
          id?: string
          notes?: string | null
          planned_quantity?: number | null
          planned_unit_code?: string | null
          planned_unit_id?: string | null
          price_unit_id?: string | null
          product_code?: string | null
          product_id?: string | null
          product_name?: string
          quantity?: number | null
          sort_order?: number
          source_item_id?: string | null
          unit_id?: string | null
          unit_price?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_purchase_items_active_source_item_id_fkey"
            columns: ["active_source_item_id"]
            isOneToOne: true
            referencedRelation: "shopping_list_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_purchase_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_purchase_items_direct_purchase_id_fkey"
            columns: ["direct_purchase_id"]
            isOneToOne: false
            referencedRelation: "direct_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_purchase_items_planned_unit_id_fkey"
            columns: ["planned_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_purchase_items_price_unit_id_fkey"
            columns: ["price_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_purchase_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_purchase_items_source_item_id_fkey"
            columns: ["source_item_id"]
            isOneToOne: false
            referencedRelation: "shopping_list_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_purchase_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_purchases: {
        Row: {
          buyer_label: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          company_id: string
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          generation_key: string | null
          id: string
          notes: string | null
          number: string
          purchase_date: string | null
          purchased_where: string | null
          shopping_list_id: string | null
          status: Database["public"]["Enums"]["direct_purchase_status"]
          total_paid: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buyer_label?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          company_id: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          generation_key?: string | null
          id?: string
          notes?: string | null
          number: string
          purchase_date?: string | null
          purchased_where?: string | null
          shopping_list_id?: string | null
          status?: Database["public"]["Enums"]["direct_purchase_status"]
          total_paid?: number | null
          updated_at?: string
        }
        Update: {
          buyer_label?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          company_id?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          generation_key?: string | null
          id?: string
          notes?: string | null
          number?: string
          purchase_date?: string | null
          purchased_where?: string | null
          shopping_list_id?: string | null
          status?: Database["public"]["Enums"]["direct_purchase_status"]
          total_paid?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_purchases_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_purchases_shopping_list_id_fkey"
            columns: ["shopping_list_id"]
            isOneToOne: false
            referencedRelation: "shopping_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      goods_receipt_item_corrections: {
        Row: {
          company_id: string
          corrected_by: string
          corrected_by_name: string | null
          created_at: string
          delta: number
          id: string
          lot_remaining_after: number | null
          movement_id: string
          new_quantity: number
          previous_quantity: number
          reason: string
          receipt_item_id: string
          unit_code: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          corrected_by: string
          corrected_by_name?: string | null
          created_at?: string
          delta: number
          id?: string
          lot_remaining_after?: number | null
          movement_id: string
          new_quantity: number
          previous_quantity: number
          reason: string
          receipt_item_id: string
          unit_code?: string | null
        }
        Update: {
          company_id?: string
          corrected_by?: string
          corrected_by_name?: string | null
          created_at?: string
          delta?: number
          id?: string
          lot_remaining_after?: number | null
          movement_id?: string
          new_quantity?: number
          previous_quantity?: number
          reason?: string
          receipt_item_id?: string
          unit_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "goods_receipt_item_corrections_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipt_item_corrections_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "inventory_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipt_item_corrections_receipt_item_id_fkey"
            columns: ["receipt_item_id"]
            isOneToOne: false
            referencedRelation: "goods_receipt_items"
            referencedColumns: ["id"]
          },
        ]
      }
      goods_receipt_items: {
        Row: {
          auto_confirmed_at: string | null
          company_id: string
          conversion_factor: number | null
          conversion_mode: string | null
          created_at: string
          delivery_item_id: string | null
          expiry_date: string | null
          id: string
          notes: string | null
          order_item_id: string | null
          package_id: string | null
          price_quantity: number | null
          price_unit_code: string | null
          price_unit_id: string | null
          producer_lot_code: string | null
          producer_name: string | null
          product_id: string
          receipt_id: string
          stock_quantity: number | null
          stock_unit_id: string | null
          unit_code: string | null
          unit_cost: number | null
          unit_id: string | null
          updated_at: string
          verified_quantity: number
        }
        ComputedFields: never
        Insert: {
          auto_confirmed_at?: string | null
          company_id: string
          conversion_factor?: number | null
          conversion_mode?: string | null
          created_at?: string
          delivery_item_id?: string | null
          expiry_date?: string | null
          id?: string
          notes?: string | null
          order_item_id?: string | null
          package_id?: string | null
          price_quantity?: number | null
          price_unit_code?: string | null
          price_unit_id?: string | null
          producer_lot_code?: string | null
          producer_name?: string | null
          product_id: string
          receipt_id: string
          stock_quantity?: number | null
          stock_unit_id?: string | null
          unit_code?: string | null
          unit_cost?: number | null
          unit_id?: string | null
          updated_at?: string
          verified_quantity: number
        }
        Update: {
          auto_confirmed_at?: string | null
          company_id?: string
          conversion_factor?: number | null
          conversion_mode?: string | null
          created_at?: string
          delivery_item_id?: string | null
          expiry_date?: string | null
          id?: string
          notes?: string | null
          order_item_id?: string | null
          package_id?: string | null
          price_quantity?: number | null
          price_unit_code?: string | null
          price_unit_id?: string | null
          producer_lot_code?: string | null
          producer_name?: string | null
          product_id?: string
          receipt_id?: string
          stock_quantity?: number | null
          stock_unit_id?: string | null
          unit_code?: string | null
          unit_cost?: number | null
          unit_id?: string | null
          updated_at?: string
          verified_quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "goods_receipt_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipt_items_delivery_item_id_fkey"
            columns: ["delivery_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_delivery_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipt_items_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipt_items_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "product_stock_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipt_items_price_unit_id_fkey"
            columns: ["price_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipt_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipt_items_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "goods_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipt_items_stock_unit_id_fkey"
            columns: ["stock_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipt_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      goods_receipts: {
        Row: {
          archive_id: string
          company_id: string
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          delivery_id: string | null
          id: string
          location_id: string
          notes: string | null
          number: string
          order_id: string
          received_at: string
          status: Database["public"]["Enums"]["goods_receipt_status"]
          supplier_record_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archive_id: string
          company_id: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          delivery_id?: string | null
          id?: string
          location_id: string
          notes?: string | null
          number: string
          order_id: string
          received_at?: string
          status?: Database["public"]["Enums"]["goods_receipt_status"]
          supplier_record_id: string
          updated_at?: string
        }
        Update: {
          archive_id?: string
          company_id?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          delivery_id?: string | null
          id?: string
          location_id?: string
          notes?: string | null
          number?: string
          order_id?: string
          received_at?: string
          status?: Database["public"]["Enums"]["goods_receipt_status"]
          supplier_record_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goods_receipts_archive_id_fkey"
            columns: ["archive_id"]
            isOneToOne: false
            referencedRelation: "danea_archives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipts_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "purchase_deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipts_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipts_supplier_record_id_fkey"
            columns: ["supplier_record_id"]
            isOneToOne: false
            referencedRelation: "supplier_records"
            referencedColumns: ["id"]
          },
        ]
      }
      hopper_read_keys: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          key_hash: string
          key_prefix: string
          key_salt: string
          last_used_at: string | null
          revoked_at: string | null
          revoked_by: string | null
          scope: string
          station_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          key_hash: string
          key_prefix: string
          key_salt: string
          last_used_at?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          scope?: string
          station_id?: string | null
          status?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          key_hash?: string
          key_prefix?: string
          key_salt?: string
          last_used_at?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          scope?: string
          station_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "hopper_read_keys_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hopper_read_keys_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "hopper_stations"
            referencedColumns: ["id"]
          },
        ]
      }
      hopper_read_log: {
        Row: {
          bucket: string
          hits: number
          minute: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          hits?: number
          minute: string
        }
        Update: {
          bucket?: string
          hits?: number
          minute?: string
        }
        Relationships: []
      }
      hopper_station_sessions: {
        Row: {
          assignment: string | null
          chosen_at: string
          company_id: string
          last_seen_at: string
          member_id: string
          opened_at: string | null
          order_id: string | null
          station_id: string
        }
        ComputedFields: never
        Insert: {
          assignment?: string | null
          chosen_at?: string
          company_id: string
          last_seen_at?: string
          member_id: string
          opened_at?: string | null
          order_id?: string | null
          station_id: string
        }
        Update: {
          assignment?: string | null
          chosen_at?: string
          company_id?: string
          last_seen_at?: string
          member_id?: string
          opened_at?: string | null
          order_id?: string | null
          station_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hopper_station_sessions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hopper_station_sessions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "company_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hopper_station_sessions_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: true
            referencedRelation: "hopper_stations"
            referencedColumns: ["id"]
          },
        ]
      }
      hopper_stations: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hopper_stations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      hopper_test_commands: {
        Row: {
          codice_scheda: string
          company_id: string
          created_at: string
          created_by: string
          durata_ms: number
          expires_at: string
          hopper_id: string
          id: string
          nome: string
          quantita: number
          unita: string
        }
        ComputedFields: never
        Insert: {
          codice_scheda: string
          company_id: string
          created_at?: string
          created_by: string
          durata_ms?: number
          expires_at?: string
          hopper_id: string
          id?: string
          nome: string
          quantita: number
          unita: string
        }
        Update: {
          codice_scheda?: string
          company_id?: string
          created_at?: string
          created_by?: string
          durata_ms?: number
          expires_at?: string
          hopper_id?: string
          id?: string
          nome?: string
          quantita?: number
          unita?: string
        }
        Relationships: [
          {
            foreignKeyName: "hopper_test_commands_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hopper_test_commands_hopper_id_fkey"
            columns: ["hopper_id"]
            isOneToOne: false
            referencedRelation: "hoppers"
            referencedColumns: ["id"]
          },
        ]
      }
      hoppers: {
        Row: {
          board_code: string
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          name: string
          product_id: string
          short_name: string | null
          sort_order: number
          station_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          board_code: string
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name: string
          product_id: string
          short_name?: string | null
          sort_order?: number
          station_id?: string | null
          updated_at?: string
        }
        Update: {
          board_code?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name?: string
          product_id?: string
          short_name?: string | null
          sort_order?: number
          station_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hoppers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoppers_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoppers_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "hopper_stations"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_contab_doc_notified: {
        Row: {
          company_id: string
          documento_id: string
          notified_at: string
          seller_company_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          documento_id: string
          notified_at?: string
          seller_company_id: string
        }
        Update: {
          company_id?: string
          documento_id?: string
          notified_at?: string
          seller_company_id?: string
        }
        Relationships: []
      }
      hub_contab_doc_requests: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          created_at: string
          customer_code: string
          documento_id: string
          id: string
          requested_by: string
          requester_company_id: string
          seller_company_id: string
          stato: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          customer_code: string
          documento_id: string
          id?: string
          requested_by: string
          requester_company_id: string
          seller_company_id: string
          stato?: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          customer_code?: string
          documento_id?: string
          id?: string
          requested_by?: string
          requester_company_id?: string
          seller_company_id?: string
          stato?: string
        }
        Relationships: [
          {
            foreignKeyName: "hub_contab_doc_requests_requester_company_id_fkey"
            columns: ["requester_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_contab_documenti: {
        Row: {
          abbuono: number | null
          anno: number | null
          annullato: boolean
          customer_code: string
          data: string | null
          destinazione: Json | null
          documento_id: string
          fattura: Json | null
          ha_pdf: boolean | null
          importo_incasso: number | null
          numero: string | null
          pagato: number | null
          residuo: number | null
          rettifiche: number | null
          scadenza: string | null
          scadenza_stato: string | null
          seller_company_id: string
          sottotipo: string | null
          stato_pagamento: string | null
          tipo: string | null
          totale: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          abbuono?: number | null
          anno?: number | null
          annullato?: boolean
          customer_code: string
          data?: string | null
          destinazione?: Json | null
          documento_id: string
          fattura?: Json | null
          ha_pdf?: boolean | null
          importo_incasso?: number | null
          numero?: string | null
          pagato?: number | null
          residuo?: number | null
          rettifiche?: number | null
          scadenza?: string | null
          scadenza_stato?: string | null
          seller_company_id: string
          sottotipo?: string | null
          stato_pagamento?: string | null
          tipo?: string | null
          totale?: number | null
          updated_at?: string
        }
        Update: {
          abbuono?: number | null
          anno?: number | null
          annullato?: boolean
          customer_code?: string
          data?: string | null
          destinazione?: Json | null
          documento_id?: string
          fattura?: Json | null
          ha_pdf?: boolean | null
          importo_incasso?: number | null
          numero?: string | null
          pagato?: number | null
          residuo?: number | null
          rettifiche?: number | null
          scadenza?: string | null
          scadenza_stato?: string | null
          seller_company_id?: string
          sottotipo?: string | null
          stato_pagamento?: string | null
          tipo?: string | null
          totale?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      hub_contab_pagamenti: {
        Row: {
          customer_code: string
          data: string | null
          documento: Json | null
          importo: number | null
          luogo_id: string | null
          metodo: string | null
          pagamento_id: string
          seller_company_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          customer_code: string
          data?: string | null
          documento?: Json | null
          importo?: number | null
          luogo_id?: string | null
          metodo?: string | null
          pagamento_id: string
          seller_company_id: string
          updated_at?: string
        }
        Update: {
          customer_code?: string
          data?: string | null
          documento?: Json | null
          importo?: number | null
          luogo_id?: string | null
          metodo?: string | null
          pagamento_id?: string
          seller_company_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      hub_contab_saldi: {
        Row: {
          aggiornato_at: string | null
          credito: number | null
          customer_code: string
          luogo_id: string | null
          luogo_nome: string | null
          saldo: number | null
          saldo_id: string
          seller_company_id: string
          totale: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aggiornato_at?: string | null
          credito?: number | null
          customer_code: string
          luogo_id?: string | null
          luogo_nome?: string | null
          saldo?: number | null
          saldo_id: string
          seller_company_id: string
          totale?: boolean
          updated_at?: string
        }
        Update: {
          aggiornato_at?: string | null
          credito?: number | null
          customer_code?: string
          luogo_id?: string | null
          luogo_nome?: string | null
          saldo?: number | null
          saldo_id?: string
          seller_company_id?: string
          totale?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      hub_contab_versioni: {
        Row: {
          applied_at: string
          customer_code: string
          seller_company_id: string
          versione: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string
          customer_code: string
          seller_company_id: string
          versione: string
        }
        Update: {
          applied_at?: string
          customer_code?: string
          seller_company_id?: string
          versione?: string
        }
        Relationships: []
      }
      hub_document_refresh_state: {
        Row: {
          company_id: string
          last_attempt_at: string
          last_new_count: number
          last_outcome: string | null
          last_success_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          last_attempt_at?: string
          last_new_count?: number
          last_outcome?: string | null
          last_success_at?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          last_attempt_at?: string
          last_new_count?: number
          last_outcome?: string | null
          last_success_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hub_document_refresh_state_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_adjustments: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          location_id: string
          notes: string | null
          product_id: string
          product_supplier_link_id: string | null
          quantity: number
          reason: string
          reference_count_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          location_id: string
          notes?: string | null
          product_id: string
          product_supplier_link_id?: string | null
          quantity: number
          reason: string
          reference_count_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          location_id?: string
          notes?: string | null
          product_id?: string
          product_supplier_link_id?: string | null
          quantity?: number
          reason?: string
          reference_count_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_adjustments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_adjustments_link_fkey"
            columns: ["product_supplier_link_id", "company_id", "product_id"]
            isOneToOne: false
            referencedRelation: "product_supplier_links"
            referencedColumns: ["id", "company_id", "product_id"]
          },
          {
            foreignKeyName: "inventory_adjustments_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_adjustments_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_adjustments_reference_count_id_fkey"
            columns: ["reference_count_id"]
            isOneToOne: false
            referencedRelation: "inventory_counts"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_count_drafts: {
        Row: {
          company_id: string
          created_at: string
          id: string
          location_id: string
          product_id: string
          product_supplier_link_id: string | null
          quantity: string
          session_id: string
          unit_code: string | null
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          location_id: string
          product_id: string
          product_supplier_link_id?: string | null
          quantity: string
          session_id: string
          unit_code?: string | null
          updated_at?: string
          updated_by: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          location_id?: string
          product_id?: string
          product_supplier_link_id?: string | null
          quantity?: string
          session_id?: string
          unit_code?: string | null
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_count_drafts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_count_drafts_link_fkey"
            columns: ["product_supplier_link_id", "company_id", "product_id"]
            isOneToOne: false
            referencedRelation: "product_supplier_links"
            referencedColumns: ["id", "company_id", "product_id"]
          },
          {
            foreignKeyName: "inventory_count_drafts_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_count_drafts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_count_drafts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "inventory_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_count_entries: {
        Row: {
          company_id: string
          conversion_factor: number | null
          counted_package_id: string | null
          counted_package_version: number | null
          counted_quantity: number | null
          created_at: string
          created_by: string | null
          entry_type: string
          id: string
          location_id: string
          non_compliant: boolean
          non_compliant_quantity: number | null
          note: string | null
          previous_quantity: number | null
          product_id: string
          product_supplier_link_id: string | null
          session_id: string
          snapshot_version: number | null
          stock_quantity: number | null
          stock_unit_id: string | null
          unit_code: string | null
          unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          conversion_factor?: number | null
          counted_package_id?: string | null
          counted_package_version?: number | null
          counted_quantity?: number | null
          created_at?: string
          created_by?: string | null
          entry_type: string
          id?: string
          location_id: string
          non_compliant?: boolean
          non_compliant_quantity?: number | null
          note?: string | null
          previous_quantity?: number | null
          product_id: string
          product_supplier_link_id?: string | null
          session_id: string
          snapshot_version?: number | null
          stock_quantity?: number | null
          stock_unit_id?: string | null
          unit_code?: string | null
          unit_id?: string | null
        }
        Update: {
          company_id?: string
          conversion_factor?: number | null
          counted_package_id?: string | null
          counted_package_version?: number | null
          counted_quantity?: number | null
          created_at?: string
          created_by?: string | null
          entry_type?: string
          id?: string
          location_id?: string
          non_compliant?: boolean
          non_compliant_quantity?: number | null
          note?: string | null
          previous_quantity?: number | null
          product_id?: string
          product_supplier_link_id?: string | null
          session_id?: string
          snapshot_version?: number | null
          stock_quantity?: number | null
          stock_unit_id?: string | null
          unit_code?: string | null
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_count_entries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_count_entries_counted_package_id_fkey"
            columns: ["counted_package_id"]
            isOneToOne: false
            referencedRelation: "product_stock_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_count_entries_link_fkey"
            columns: ["product_supplier_link_id", "company_id", "product_id"]
            isOneToOne: false
            referencedRelation: "product_supplier_links"
            referencedColumns: ["id", "company_id", "product_id"]
          },
          {
            foreignKeyName: "inventory_count_entries_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_count_entries_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_count_entries_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "inventory_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_count_entries_stock_unit_id_fkey"
            columns: ["stock_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_count_entries_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_counts: {
        Row: {
          company_id: string
          conversion_factor: number | null
          count_breakdown: Json | null
          counted_at: string
          counted_by: string | null
          counted_package_id: string | null
          counted_package_version: number | null
          counted_quantity: number
          created_at: string
          difference: number | null
          id: string
          location_id: string
          non_compliant: boolean
          non_compliant_note: string | null
          non_compliant_quantity: number | null
          notes: string | null
          previous_quantity: number
          product_id: string
          product_supplier_link_id: string | null
          recount_requested_at: string | null
          recount_requested_by: string | null
          session_id: string
          snapshot_version: number | null
          stock_quantity: number | null
          stock_unit_id: string | null
          unit_code: string | null
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          conversion_factor?: number | null
          count_breakdown?: Json | null
          counted_at?: string
          counted_by?: string | null
          counted_package_id?: string | null
          counted_package_version?: number | null
          counted_quantity: number
          created_at?: string
          difference?: never
          id?: string
          location_id: string
          non_compliant?: boolean
          non_compliant_note?: string | null
          non_compliant_quantity?: number | null
          notes?: string | null
          previous_quantity?: number
          product_id: string
          product_supplier_link_id?: string | null
          recount_requested_at?: string | null
          recount_requested_by?: string | null
          session_id: string
          snapshot_version?: number | null
          stock_quantity?: number | null
          stock_unit_id?: string | null
          unit_code?: string | null
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          conversion_factor?: number | null
          count_breakdown?: Json | null
          counted_at?: string
          counted_by?: string | null
          counted_package_id?: string | null
          counted_package_version?: number | null
          counted_quantity?: number
          created_at?: string
          difference?: never
          id?: string
          location_id?: string
          non_compliant?: boolean
          non_compliant_note?: string | null
          non_compliant_quantity?: number | null
          notes?: string | null
          previous_quantity?: number
          product_id?: string
          product_supplier_link_id?: string | null
          recount_requested_at?: string | null
          recount_requested_by?: string | null
          session_id?: string
          snapshot_version?: number | null
          stock_quantity?: number | null
          stock_unit_id?: string | null
          unit_code?: string | null
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_counts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_counts_counted_package_id_fkey"
            columns: ["counted_package_id"]
            isOneToOne: false
            referencedRelation: "product_stock_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_counts_link_fkey"
            columns: ["product_supplier_link_id", "company_id", "product_id"]
            isOneToOne: false
            referencedRelation: "product_supplier_links"
            referencedColumns: ["id", "company_id", "product_id"]
          },
          {
            foreignKeyName: "inventory_counts_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_counts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_counts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "inventory_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_counts_stock_unit_id_fkey"
            columns: ["stock_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_counts_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_locations: {
        Row: {
          code: string | null
          company_id: string
          created_at: string
          created_by: string | null
          destination_address_id: string | null
          id: string
          is_default: boolean
          name: string
          notes: string | null
          status: Database["public"]["Enums"]["entity_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          destination_address_id?: string | null
          id?: string
          is_default?: boolean
          name: string
          notes?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
        }
        Update: {
          code?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          destination_address_id?: string | null
          id?: string
          is_default?: boolean
          name?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_locations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_locations_destination_address_id_fkey"
            columns: ["destination_address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          archive_id: string | null
          company_id: string
          conversion_factor: number | null
          conversion_mode: string | null
          created_at: string
          created_by: string | null
          id: string
          location_id: string
          movement_type: Database["public"]["Enums"]["inventory_movement_type"]
          notes: string | null
          original_quantity: number | null
          original_unit_code: string | null
          original_unit_id: string | null
          package_id: string | null
          product_id: string
          product_supplier_link_id: string | null
          quantity: number
          source_id: string | null
          source_table: string | null
          stock_lot_id: string | null
          stock_unit_id: string | null
          unit_code: string | null
          unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_id?: string | null
          company_id: string
          conversion_factor?: number | null
          conversion_mode?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          location_id: string
          movement_type: Database["public"]["Enums"]["inventory_movement_type"]
          notes?: string | null
          original_quantity?: number | null
          original_unit_code?: string | null
          original_unit_id?: string | null
          package_id?: string | null
          product_id: string
          product_supplier_link_id?: string | null
          quantity: number
          source_id?: string | null
          source_table?: string | null
          stock_lot_id?: string | null
          stock_unit_id?: string | null
          unit_code?: string | null
          unit_id?: string | null
        }
        Update: {
          archive_id?: string | null
          company_id?: string
          conversion_factor?: number | null
          conversion_mode?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          location_id?: string
          movement_type?: Database["public"]["Enums"]["inventory_movement_type"]
          notes?: string | null
          original_quantity?: number | null
          original_unit_code?: string | null
          original_unit_id?: string | null
          package_id?: string | null
          product_id?: string
          product_supplier_link_id?: string | null
          quantity?: number
          source_id?: string | null
          source_table?: string | null
          stock_lot_id?: string | null
          stock_unit_id?: string | null
          unit_code?: string | null
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_archive_id_fkey"
            columns: ["archive_id"]
            isOneToOne: false
            referencedRelation: "danea_archives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_link_fkey"
            columns: ["product_supplier_link_id", "company_id", "product_id"]
            isOneToOne: false
            referencedRelation: "product_supplier_links"
            referencedColumns: ["id", "company_id", "product_id"]
          },
          {
            foreignKeyName: "inventory_movements_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_original_unit_id_fkey"
            columns: ["original_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "product_stock_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_stock_lot_id_fkey"
            columns: ["stock_lot_id"]
            isOneToOne: false
            referencedRelation: "stock_lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_stock_unit_id_fkey"
            columns: ["stock_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_purchase_evaluation_items: {
        Row: {
          company_id: string
          created_at: string
          decided_quantity: number | null
          id: string
          product_id: string
          session_id: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          decided_quantity?: number | null
          id?: string
          product_id: string
          session_id: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          decided_quantity?: number | null
          id?: string
          product_id?: string
          session_id?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_purchase_evaluation_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_purchase_evaluation_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_purchase_evaluation_items_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "inventory_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_session_products: {
        Row: {
          company_id: string
          created_at: string
          id: string
          location_id: string
          product_id: string
          product_supplier_link_id: string | null
          session_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          location_id: string
          product_id: string
          product_supplier_link_id?: string | null
          session_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          location_id?: string
          product_id?: string
          product_supplier_link_id?: string | null
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_session_products_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_session_products_link_fkey"
            columns: ["product_supplier_link_id", "company_id", "product_id"]
            isOneToOne: false
            referencedRelation: "product_supplier_links"
            referencedColumns: ["id", "company_id", "product_id"]
          },
          {
            foreignKeyName: "inventory_session_products_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_session_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_session_products_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "inventory_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_sessions: {
        Row: {
          archive_id: string
          company_id: string
          created_at: string
          created_by: string | null
          finished_at: string | null
          id: string
          location_id: string | null
          name: string
          notes: string | null
          purchase_evaluated_at: string | null
          purchase_evaluated_by: string | null
          purchase_list_id: string | null
          reopen_baseline: Json | null
          scope: Database["public"]["Enums"]["inventory_session_scope"]
          started_at: string
          status: Database["public"]["Enums"]["inventory_session_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archive_id: string
          company_id: string
          created_at?: string
          created_by?: string | null
          finished_at?: string | null
          id?: string
          location_id?: string | null
          name: string
          notes?: string | null
          purchase_evaluated_at?: string | null
          purchase_evaluated_by?: string | null
          purchase_list_id?: string | null
          reopen_baseline?: Json | null
          scope?: Database["public"]["Enums"]["inventory_session_scope"]
          started_at?: string
          status?: Database["public"]["Enums"]["inventory_session_status"]
          updated_at?: string
        }
        Update: {
          archive_id?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          finished_at?: string | null
          id?: string
          location_id?: string | null
          name?: string
          notes?: string | null
          purchase_evaluated_at?: string | null
          purchase_evaluated_by?: string | null
          purchase_list_id?: string | null
          reopen_baseline?: Json | null
          scope?: Database["public"]["Enums"]["inventory_session_scope"]
          started_at?: string
          status?: Database["public"]["Enums"]["inventory_session_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_sessions_archive_id_fkey"
            columns: ["archive_id"]
            isOneToOne: false
            referencedRelation: "danea_archives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_sessions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_sessions_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_sessions_purchase_list_id_fkey"
            columns: ["purchase_list_id"]
            isOneToOne: false
            referencedRelation: "shopping_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_reads: {
        Row: {
          dismissed_at: string | null
          notification_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dismissed_at?: string | null
          notification_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          dismissed_at?: string | null
          notification_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_reads_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          company_id: string
          created_at: string
          entity_id: string | null
          id: string
          link: string | null
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          company_id: string
          created_at?: string
          entity_id?: string | null
          id?: string
          link?: string | null
          title: string
          type: string
        }
        Update: {
          body?: string | null
          company_id?: string
          created_at?: string
          entity_id?: string | null
          id?: string
          link?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      order_preparation_added_lines: {
        Row: {
          added_by: string
          close_reason: string | null
          close_reason_text: string | null
          company_id: string
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          customer_notified_at: string | null
          effective_weight_kg: number | null
          gross_weight_kg: number | null
          id: string
          order_id: string
          outcome: string | null
          prepared_quantity: number | null
          prepared_unit_code: string | null
          preparer_note: string | null
          price_unit_code: string | null
          product_code: string | null
          product_id: string
          product_name: string
          removed_at: string | null
          removed_by: string | null
          requested_quantity: number
          state: string
          tare_containers: number | null
          tare_id: string | null
          tare_weight_kg: number | null
          unit_code: string
          unit_id: string | null
          updated_at: string
          version: number
          weight_source_edited: boolean | null
          weight_source_id: string | null
          weight_source_kind: string | null
          weight_source_name: string | null
          preparation_added_line_complete: boolean | null
        }
        ComputedFields: "preparation_added_line_complete"
        Insert: {
          added_by: string
          close_reason?: string | null
          close_reason_text?: string | null
          company_id: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          customer_notified_at?: string | null
          effective_weight_kg?: number | null
          gross_weight_kg?: number | null
          id?: string
          order_id: string
          outcome?: string | null
          prepared_quantity?: number | null
          prepared_unit_code?: string | null
          preparer_note?: string | null
          price_unit_code?: string | null
          product_code?: string | null
          product_id: string
          product_name: string
          removed_at?: string | null
          removed_by?: string | null
          requested_quantity: number
          state?: string
          tare_containers?: number | null
          tare_id?: string | null
          tare_weight_kg?: number | null
          unit_code: string
          unit_id?: string | null
          updated_at?: string
          version?: number
          weight_source_edited?: boolean | null
          weight_source_id?: string | null
          weight_source_kind?: string | null
          weight_source_name?: string | null
        }
        Update: {
          added_by?: string
          close_reason?: string | null
          close_reason_text?: string | null
          company_id?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          customer_notified_at?: string | null
          effective_weight_kg?: number | null
          gross_weight_kg?: number | null
          id?: string
          order_id?: string
          outcome?: string | null
          prepared_quantity?: number | null
          prepared_unit_code?: string | null
          preparer_note?: string | null
          price_unit_code?: string | null
          product_code?: string | null
          product_id?: string
          product_name?: string
          removed_at?: string | null
          removed_by?: string | null
          requested_quantity?: number
          state?: string
          tare_containers?: number | null
          tare_id?: string | null
          tare_weight_kg?: number | null
          unit_code?: string
          unit_id?: string | null
          updated_at?: string
          version?: number
          weight_source_edited?: boolean | null
          weight_source_id?: string | null
          weight_source_kind?: string | null
          weight_source_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_preparation_added_lines_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_preparation_added_lines_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_preparation_added_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_preparation_added_lines_tare_id_fkey"
            columns: ["tare_id"]
            isOneToOne: false
            referencedRelation: "company_tares"
            referencedColumns: ["id"]
          },
        ]
      }
      order_preparation_events: {
        Row: {
          action: string
          actor_user_id: string
          added_line_id: string | null
          after_data: NonNullable<Json>
          assigned_member_id: string | null
          before_data: Json | null
          company_id: string
          created_at: string
          id: string
          item_id: string | null
          order_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id: string
          added_line_id?: string | null
          after_data: NonNullable<Json>
          assigned_member_id?: string | null
          before_data?: Json | null
          company_id: string
          created_at?: string
          id?: string
          item_id?: string | null
          order_id: string
        }
        Update: {
          action?: string
          actor_user_id?: string
          added_line_id?: string | null
          after_data?: NonNullable<Json>
          assigned_member_id?: string | null
          before_data?: Json | null
          company_id?: string
          created_at?: string
          id?: string
          item_id?: string | null
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_preparation_events_added_line_id_fkey"
            columns: ["added_line_id"]
            isOneToOne: false
            referencedRelation: "order_preparation_added_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_preparation_events_assigned_member_id_fkey"
            columns: ["assigned_member_id"]
            isOneToOne: false
            referencedRelation: "company_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_preparation_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_preparation_events_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_preparation_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "order_preparations"
            referencedColumns: ["order_id"]
          },
        ]
      }
      order_preparation_line_lots: {
        Row: {
          added_line_id: string | null
          code_generated: boolean
          company_id: string
          created_at: string
          created_by: string
          id: string
          is_proposed: boolean
          item_id: string | null
          lot_code: string | null
          order_id: string
          producer_lot_code: string | null
          producer_name: string | null
          quantity: number | null
          stock_lot_id: string | null
          supplier_name: string | null
          supplier_record_id: string | null
          unit_code: string | null
        }
        ComputedFields: never
        Insert: {
          added_line_id?: string | null
          code_generated?: boolean
          company_id: string
          created_at?: string
          created_by: string
          id?: string
          is_proposed?: boolean
          item_id?: string | null
          lot_code?: string | null
          order_id: string
          producer_lot_code?: string | null
          producer_name?: string | null
          quantity?: number | null
          stock_lot_id?: string | null
          supplier_name?: string | null
          supplier_record_id?: string | null
          unit_code?: string | null
        }
        Update: {
          added_line_id?: string | null
          code_generated?: boolean
          company_id?: string
          created_at?: string
          created_by?: string
          id?: string
          is_proposed?: boolean
          item_id?: string | null
          lot_code?: string | null
          order_id?: string
          producer_lot_code?: string | null
          producer_name?: string | null
          quantity?: number | null
          stock_lot_id?: string | null
          supplier_name?: string | null
          supplier_record_id?: string | null
          unit_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_preparation_line_lots_added_line_id_fkey"
            columns: ["added_line_id"]
            isOneToOne: false
            referencedRelation: "order_preparation_added_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_preparation_line_lots_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_preparation_line_lots_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_preparation_line_lots_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_preparation_line_lots_stock_lot_id_fkey"
            columns: ["stock_lot_id"]
            isOneToOne: false
            referencedRelation: "stock_lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_preparation_line_lots_supplier_record_id_fkey"
            columns: ["supplier_record_id"]
            isOneToOne: false
            referencedRelation: "supplier_records"
            referencedColumns: ["id"]
          },
        ]
      }
      order_preparation_lines: {
        Row: {
          close_reason: string | null
          close_reason_text: string | null
          company_id: string
          confirmed_at: string | null
          confirmed_by: string | null
          customer_notified_at: string | null
          effective_weight_kg: number | null
          gross_weight_kg: number | null
          item_id: string
          order_id: string
          outcome: string | null
          prepared_quantity: number | null
          preparer_note: string | null
          requested_quantity: number | null
          source_signature: string
          state: string
          tare_containers: number | null
          tare_id: string | null
          tare_weight_kg: number | null
          unit_code: string | null
          unit_id: string | null
          updated_at: string
          version: number
          weight_source_edited: boolean | null
          weight_source_id: string | null
          weight_source_kind: string | null
          weight_source_name: string | null
        }
        ComputedFields: never
        Insert: {
          close_reason?: string | null
          close_reason_text?: string | null
          company_id: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          customer_notified_at?: string | null
          effective_weight_kg?: number | null
          gross_weight_kg?: number | null
          item_id: string
          order_id: string
          outcome?: string | null
          prepared_quantity?: number | null
          preparer_note?: string | null
          requested_quantity?: number | null
          source_signature: string
          state?: string
          tare_containers?: number | null
          tare_id?: string | null
          tare_weight_kg?: number | null
          unit_code?: string | null
          unit_id?: string | null
          updated_at?: string
          version?: number
          weight_source_edited?: boolean | null
          weight_source_id?: string | null
          weight_source_kind?: string | null
          weight_source_name?: string | null
        }
        Update: {
          close_reason?: string | null
          close_reason_text?: string | null
          company_id?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          customer_notified_at?: string | null
          effective_weight_kg?: number | null
          gross_weight_kg?: number | null
          item_id?: string
          order_id?: string
          outcome?: string | null
          prepared_quantity?: number | null
          preparer_note?: string | null
          requested_quantity?: number | null
          source_signature?: string
          state?: string
          tare_containers?: number | null
          tare_id?: string | null
          tare_weight_kg?: number | null
          unit_code?: string | null
          unit_id?: string | null
          updated_at?: string
          version?: number
          weight_source_edited?: boolean | null
          weight_source_id?: string | null
          weight_source_kind?: string | null
          weight_source_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_preparation_lines_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_preparation_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "purchase_order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_preparation_lines_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "order_preparations"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "order_preparation_lines_tare_id_fkey"
            columns: ["tare_id"]
            isOneToOne: false
            referencedRelation: "company_tares"
            referencedColumns: ["id"]
          },
        ]
      }
      order_preparations: {
        Row: {
          assigned_member_id: string | null
          company_id: string
          customer_message: string | null
          customer_notified_at: string | null
          order_id: string
          ready_at: string | null
          ready_by: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          assigned_member_id?: string | null
          company_id: string
          customer_message?: string | null
          customer_notified_at?: string | null
          order_id: string
          ready_at?: string | null
          ready_by?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          assigned_member_id?: string | null
          company_id?: string
          customer_message?: string | null
          customer_notified_at?: string | null
          order_id?: string
          ready_at?: string | null
          ready_by?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_preparations_assigned_member_id_fkey"
            columns: ["assigned_member_id"]
            isOneToOne: false
            referencedRelation: "company_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_preparations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_preparations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_audit_log: {
        Row: {
          action: string
          actor_user_id: string
          created_at: string
          details: Json | null
          id: string
          section: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id: string
          created_at?: string
          details?: Json | null
          id?: string
          section: string
        }
        Update: {
          action?: string
          actor_user_id?: string
          created_at?: string
          details?: Json | null
          id?: string
          section?: string
        }
        Relationships: []
      }
      platform_consents: {
        Row: {
          accepted_at: string
          id: string
          source: string
          text_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          id?: string
          source: string
          text_version: string
          user_id: string
        }
        Update: {
          accepted_at?: string
          id?: string
          source?: string
          text_version?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_team_members: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_super: boolean
          perm_assistenza: string
          perm_aziende: string
          perm_impostazioni: string
          perm_registro: string
          perm_utenti: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_super?: boolean
          perm_assistenza?: string
          perm_aziende?: string
          perm_impostazioni?: string
          perm_registro?: string
          perm_utenti?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_super?: boolean
          perm_assistenza?: string
          perm_aziende?: string
          perm_impostazioni?: string
          perm_registro?: string
          perm_utenti?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_test_companies: {
        Row: {
          company_id: string
          created_at: string
          note: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          note?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_test_companies_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_usage_events: {
        Row: {
          area: string
          company_kind: string | null
          device: string
          element_key: string | null
          event_type: string
          id: string
          metric_value: number | null
          occurred_at: string
          page_key: string
          role: string | null
          visit_id: string
        }
        ComputedFields: never
        Insert: {
          area: string
          company_kind?: string | null
          device: string
          element_key?: string | null
          event_type: string
          id?: string
          metric_value?: number | null
          occurred_at?: string
          page_key: string
          role?: string | null
          visit_id: string
        }
        Update: {
          area?: string
          company_kind?: string | null
          device?: string
          element_key?: string | null
          event_type?: string
          id?: string
          metric_value?: number | null
          occurred_at?: string
          page_key?: string
          role?: string | null
          visit_id?: string
        }
        Relationships: []
      }
      preparation_reference_counters: {
        Row: {
          company_id: string
          last_number: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          last_number?: number
        }
        Update: {
          company_id?: string
          last_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "preparation_reference_counters_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      product_danea_supplier_matches: {
        Row: {
          company_id: string
          created_at: string
          danea_supplier_code: string | null
          danea_supplier_name: string | null
          decided_at: string | null
          decided_by: string | null
          id: string
          product_id: string
          status: Database["public"]["Enums"]["danea_supplier_match_status"]
          supplier_record_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          danea_supplier_code?: string | null
          danea_supplier_name?: string | null
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          product_id: string
          status?: Database["public"]["Enums"]["danea_supplier_match_status"]
          supplier_record_id?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          danea_supplier_code?: string | null
          danea_supplier_name?: string | null
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          product_id?: string
          status?: Database["public"]["Enums"]["danea_supplier_match_status"]
          supplier_record_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_danea_supplier_matches_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_danea_supplier_matches_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_danea_supplier_matches_supplier_record_id_fkey"
            columns: ["supplier_record_id"]
            isOneToOne: false
            referencedRelation: "supplier_records"
            referencedColumns: ["id"]
          },
        ]
      }
      product_direct_purchase_preferences: {
        Row: {
          company_id: string
          created_at: string
          id: string
          is_preferred: boolean
          preferred_set_at: string | null
          preferred_set_by: string | null
          product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          is_preferred?: boolean
          preferred_set_at?: string | null
          preferred_set_by?: string | null
          product_id: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          is_preferred?: boolean
          preferred_set_at?: string | null
          preferred_set_by?: string | null
          product_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_direct_purchase_preferences_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_direct_purchase_preferences_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_habitual_locations: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          is_primary: boolean
          location_id: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_primary?: boolean
          location_id: string
          product_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_primary?: boolean
          location_id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_habitual_locations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_habitual_locations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_habitual_locations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          archive_id: string
          byte_size: number
          checksum_sha256: string
          company_id: string
          content_type: string
          created_at: string
          height: number
          id: string
          image_path: string
          product_id: string
          thumbnail_byte_size: number
          thumbnail_height: number
          thumbnail_path: string
          thumbnail_width: number
          updated_at: string
          uploaded_by: string
          width: number
        }
        ComputedFields: never
        Insert: {
          archive_id: string
          byte_size: number
          checksum_sha256: string
          company_id: string
          content_type: string
          created_at?: string
          height: number
          id?: string
          image_path: string
          product_id: string
          thumbnail_byte_size: number
          thumbnail_height: number
          thumbnail_path: string
          thumbnail_width: number
          updated_at?: string
          uploaded_by: string
          width: number
        }
        Update: {
          archive_id?: string
          byte_size?: number
          checksum_sha256?: string
          company_id?: string
          content_type?: string
          created_at?: string
          height?: number
          id?: string
          image_path?: string
          product_id?: string
          thumbnail_byte_size?: number
          thumbnail_height?: number
          thumbnail_path?: string
          thumbnail_width?: number
          updated_at?: string
          uploaded_by?: string
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_images_archive_id_fkey"
            columns: ["archive_id"]
            isOneToOne: false
            referencedRelation: "danea_archives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_images_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_inventory_units: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          product_id: string
          unit_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          product_id: string
          unit_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          product_id?: string
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_inventory_units_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_inventory_units_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_inventory_units_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      product_preparation_defaults: {
        Row: {
          company_id: string
          product_id: string
          tare_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          product_id: string
          tare_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          product_id?: string
          tare_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_preparation_defaults_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_preparation_defaults_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_preparation_defaults_tare_id_fkey"
            columns: ["tare_id"]
            isOneToOne: false
            referencedRelation: "company_tares"
            referencedColumns: ["id"]
          },
        ]
      }
      product_prices: {
        Row: {
          company_id: string
          created_at: string
          gross_price: number | null
          id: string
          list_number: number
          net_price: number | null
          product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          gross_price?: number | null
          id?: string
          list_number: number
          net_price?: number | null
          product_id: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          gross_price?: number | null
          id?: string
          list_number?: number
          net_price?: number | null
          product_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_prices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_prices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_purchase_proposal_events: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          event_type: string
          id: string
          note: string | null
          product_id: string
          proposal_id: string
          reference_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          event_type: string
          id?: string
          note?: string | null
          product_id: string
          proposal_id: string
          reference_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          event_type?: string
          id?: string
          note?: string | null
          product_id?: string
          proposal_id?: string
          reference_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_purchase_proposal_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_purchase_proposal_events_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_purchase_proposal_events_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "product_purchase_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      product_purchase_proposals: {
        Row: {
          company_id: string
          created_at: string
          flag_count: number
          id: string
          last_flagged_at: string
          last_flagged_by: string | null
          opened_at: string
          opened_by: string | null
          opened_note: string | null
          origin: string
          product_id: string
          resolution_note: string | null
          resolution_reason: string | null
          resolved_at: string | null
          resolved_by: string | null
          session_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          flag_count?: number
          id?: string
          last_flagged_at?: string
          last_flagged_by?: string | null
          opened_at?: string
          opened_by?: string | null
          opened_note?: string | null
          origin?: string
          product_id: string
          resolution_note?: string | null
          resolution_reason?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          session_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          flag_count?: number
          id?: string
          last_flagged_at?: string
          last_flagged_by?: string | null
          opened_at?: string
          opened_by?: string | null
          opened_note?: string | null
          origin?: string
          product_id?: string
          resolution_note?: string | null
          resolution_reason?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          session_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_purchase_proposals_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_purchase_proposals_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_purchase_proposals_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "inventory_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      product_purchase_units: {
        Row: {
          company_id: string
          is_default: boolean
          product_id: string
          unit_id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          is_default?: boolean
          product_id: string
          unit_id: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          company_id?: string
          is_default?: boolean
          product_id?: string
          unit_id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_purchase_units_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_purchase_units_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_purchase_units_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      product_sale_units: {
        Row: {
          company_id: string
          conversion_factor: number | null
          conversion_reference_um: string | null
          conversion_type: Database["public"]["Enums"]["sale_conversion_type"]
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          is_customer_visible: boolean
          is_default: boolean
          needs_review: boolean
          product_id: string
          unit_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          conversion_factor?: number | null
          conversion_reference_um?: string | null
          conversion_type?: Database["public"]["Enums"]["sale_conversion_type"]
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          is_customer_visible?: boolean
          is_default?: boolean
          needs_review?: boolean
          product_id: string
          unit_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          conversion_factor?: number | null
          conversion_reference_um?: string | null
          conversion_type?: Database["public"]["Enums"]["sale_conversion_type"]
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          is_customer_visible?: boolean
          is_default?: boolean
          needs_review?: boolean
          product_id?: string
          unit_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_sale_units_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_sale_units_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_sale_units_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      product_stock_packages: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          package_version: number
          product_id: string
          status: Database["public"]["Enums"]["entity_status"]
          stock_quantity: number
          unit_id: string
          updated_at: string
          verified_stock_unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          package_version?: number
          product_id: string
          status?: Database["public"]["Enums"]["entity_status"]
          stock_quantity: number
          unit_id: string
          updated_at?: string
          verified_stock_unit_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          package_version?: number
          product_id?: string
          status?: Database["public"]["Enums"]["entity_status"]
          stock_quantity?: number
          unit_id?: string
          updated_at?: string
          verified_stock_unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_stock_packages_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_stock_packages_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_stock_packages_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_stock_packages_verified_stock_unit_id_fkey"
            columns: ["verified_stock_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      product_stock_settings: {
        Row: {
          company_id: string
          coverage_days: number | null
          created_at: string
          created_by: string | null
          id: string
          min_stock: number | null
          notes: string | null
          order_multiple: number | null
          perishability: string | null
          product_id: string
          stock_unit_id: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          coverage_days?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          min_stock?: number | null
          notes?: string | null
          order_multiple?: number | null
          perishability?: string | null
          product_id: string
          stock_unit_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          coverage_days?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          min_stock?: number | null
          notes?: string | null
          order_multiple?: number | null
          perishability?: string | null
          product_id?: string
          stock_unit_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_stock_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_stock_settings_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_stock_settings_stock_unit_id_fkey"
            columns: ["stock_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      product_supplier_costs: {
        Row: {
          company_id: string
          created_at: string
          id: string
          product_id: string
          received_at: string
          supplier_code: string | null
          supplier_gross_price: number | null
          supplier_name: string | null
          supplier_net_price: number | null
          supplier_product_code: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          product_id: string
          received_at?: string
          supplier_code?: string | null
          supplier_gross_price?: number | null
          supplier_name?: string | null
          supplier_net_price?: number | null
          supplier_product_code?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          product_id?: string
          received_at?: string
          supplier_code?: string | null
          supplier_gross_price?: number | null
          supplier_name?: string | null
          supplier_net_price?: number | null
          supplier_product_code?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_supplier_costs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_supplier_costs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_supplier_link_units: {
        Row: {
          company_id: string
          conversion_factor: number | null
          conversion_mode: string | null
          conversion_type: Database["public"]["Enums"]["sale_conversion_type"]
          created_at: string
          created_by: string | null
          id: string
          indicative_factor: number | null
          is_active: boolean
          is_default: boolean
          link_id: string
          package_id: string | null
          stock_conversion_factor: number | null
          unit_id: string
          updated_at: string
          verified_package_version: number | null
          verified_stock_unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          conversion_factor?: number | null
          conversion_mode?: string | null
          conversion_type?: Database["public"]["Enums"]["sale_conversion_type"]
          created_at?: string
          created_by?: string | null
          id?: string
          indicative_factor?: number | null
          is_active?: boolean
          is_default?: boolean
          link_id: string
          package_id?: string | null
          stock_conversion_factor?: number | null
          unit_id: string
          updated_at?: string
          verified_package_version?: number | null
          verified_stock_unit_id?: string | null
        }
        Update: {
          company_id?: string
          conversion_factor?: number | null
          conversion_mode?: string | null
          conversion_type?: Database["public"]["Enums"]["sale_conversion_type"]
          created_at?: string
          created_by?: string | null
          id?: string
          indicative_factor?: number | null
          is_active?: boolean
          is_default?: boolean
          link_id?: string
          package_id?: string | null
          stock_conversion_factor?: number | null
          unit_id?: string
          updated_at?: string
          verified_package_version?: number | null
          verified_stock_unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_supplier_link_units_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_supplier_link_units_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "product_supplier_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_supplier_link_units_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "product_stock_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_supplier_link_units_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_supplier_link_units_verified_stock_unit_id_fkey"
            columns: ["verified_stock_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      product_supplier_links: {
        Row: {
          b2b_item_id: string | null
          company_id: string
          conversion_factor: number | null
          conversion_reference_um: string | null
          created_at: string
          created_by: string | null
          delivery_month_day: number | null
          delivery_weekdays: number[] | null
          id: string
          is_active: boolean
          is_preferred: boolean
          lead_time_days: number | null
          manual_cost: number | null
          manual_cost_at: string | null
          min_quantity: number | null
          notes: string | null
          origin: Database["public"]["Enums"]["product_supplier_origin"]
          preferred_set_at: string | null
          preferred_set_by: string | null
          price_unit_id: string | null
          product_id: string
          purchase_unit_id: string | null
          sourcing_priority: number | null
          supplier_company_id: string | null
          supplier_product_code: string | null
          supplier_record_id: string
          supplier_reference_label: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          b2b_item_id?: string | null
          company_id: string
          conversion_factor?: number | null
          conversion_reference_um?: string | null
          created_at?: string
          created_by?: string | null
          delivery_month_day?: number | null
          delivery_weekdays?: number[] | null
          id?: string
          is_active?: boolean
          is_preferred?: boolean
          lead_time_days?: number | null
          manual_cost?: number | null
          manual_cost_at?: string | null
          min_quantity?: number | null
          notes?: string | null
          origin?: Database["public"]["Enums"]["product_supplier_origin"]
          preferred_set_at?: string | null
          preferred_set_by?: string | null
          price_unit_id?: string | null
          product_id: string
          purchase_unit_id?: string | null
          sourcing_priority?: number | null
          supplier_company_id?: string | null
          supplier_product_code?: string | null
          supplier_record_id: string
          supplier_reference_label?: string | null
          updated_at?: string
        }
        Update: {
          b2b_item_id?: string | null
          company_id?: string
          conversion_factor?: number | null
          conversion_reference_um?: string | null
          created_at?: string
          created_by?: string | null
          delivery_month_day?: number | null
          delivery_weekdays?: number[] | null
          id?: string
          is_active?: boolean
          is_preferred?: boolean
          lead_time_days?: number | null
          manual_cost?: number | null
          manual_cost_at?: string | null
          min_quantity?: number | null
          notes?: string | null
          origin?: Database["public"]["Enums"]["product_supplier_origin"]
          preferred_set_at?: string | null
          preferred_set_by?: string | null
          price_unit_id?: string | null
          product_id?: string
          purchase_unit_id?: string | null
          sourcing_priority?: number | null
          supplier_company_id?: string | null
          supplier_product_code?: string | null
          supplier_record_id?: string
          supplier_reference_label?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_supplier_links_b2b_item_id_fkey"
            columns: ["b2b_item_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_supplier_links_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_supplier_links_price_unit_id_fkey"
            columns: ["price_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_supplier_links_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_supplier_links_purchase_unit_id_fkey"
            columns: ["purchase_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_supplier_links_supplier_company_id_fkey"
            columns: ["supplier_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_supplier_links_supplier_record_id_fkey"
            columns: ["supplier_record_id"]
            isOneToOne: false
            referencedRelation: "supplier_records"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          archive_id: string
          b2b_visible: boolean
          barcode: string | null
          category: string | null
          code: string
          commercial_availability: Database["public"]["Enums"]["product_commercial_availability"]
          company_id: string
          created_at: string
          created_from_company_id: string | null
          created_from_document_id: string | null
          created_from_product_id: string | null
          custom_field_1: string | null
          custom_field_2: string | null
          custom_field_3: string | null
          custom_field_4: string | null
          customer_note: string | null
          danea_internal_id: string | null
          danea_um: string | null
          description: string | null
          description_html: string | null
          first_received_at: string
          id: string
          image_file_name: string | null
          image_folder: string | null
          is_managed: boolean
          last_received_at: string
          last_sync_run_id: string | null
          library_image_id: string | null
          link: string | null
          notes: string | null
          origin: Database["public"]["Enums"]["product_origin"]
          prefer_library_image: boolean
          price_unit_id: string | null
          producer_name: string | null
          product_type: string | null
          publish_status: Database["public"]["Enums"]["product_publish_status"]
          raw_payload: Json | null
          size_um: string | null
          stock_base_at: string | null
          stock_unit_id: string | null
          subcategory: string | null
          subcategory_levels: string[] | null
          supplier_code: string | null
          supplier_name: string | null
          supplier_name_changed_at: string | null
          supplier_notes: string | null
          supplier_previous_name: string | null
          supplier_product_code: string | null
          unpublished_at: string | null
          updated_at: string
          vat_class: string | null
          vat_code: string | null
          vat_description: string | null
          vat_perc: number | null
          weight_um: string | null
        }
        ComputedFields: never
        Insert: {
          archive_id: string
          b2b_visible?: boolean
          barcode?: string | null
          category?: string | null
          code: string
          commercial_availability?: Database["public"]["Enums"]["product_commercial_availability"]
          company_id: string
          created_at?: string
          created_from_company_id?: string | null
          created_from_document_id?: string | null
          created_from_product_id?: string | null
          custom_field_1?: string | null
          custom_field_2?: string | null
          custom_field_3?: string | null
          custom_field_4?: string | null
          customer_note?: string | null
          danea_internal_id?: string | null
          danea_um?: string | null
          description?: string | null
          description_html?: string | null
          first_received_at?: string
          id?: string
          image_file_name?: string | null
          image_folder?: string | null
          is_managed?: boolean
          last_received_at?: string
          last_sync_run_id?: string | null
          library_image_id?: string | null
          link?: string | null
          notes?: string | null
          origin?: Database["public"]["Enums"]["product_origin"]
          prefer_library_image?: boolean
          price_unit_id?: string | null
          producer_name?: string | null
          product_type?: string | null
          publish_status?: Database["public"]["Enums"]["product_publish_status"]
          raw_payload?: Json | null
          size_um?: string | null
          stock_base_at?: string | null
          stock_unit_id?: string | null
          subcategory?: string | null
          subcategory_levels?: string[] | null
          supplier_code?: string | null
          supplier_name?: string | null
          supplier_name_changed_at?: string | null
          supplier_notes?: string | null
          supplier_previous_name?: string | null
          supplier_product_code?: string | null
          unpublished_at?: string | null
          updated_at?: string
          vat_class?: string | null
          vat_code?: string | null
          vat_description?: string | null
          vat_perc?: number | null
          weight_um?: string | null
        }
        Update: {
          archive_id?: string
          b2b_visible?: boolean
          barcode?: string | null
          category?: string | null
          code?: string
          commercial_availability?: Database["public"]["Enums"]["product_commercial_availability"]
          company_id?: string
          created_at?: string
          created_from_company_id?: string | null
          created_from_document_id?: string | null
          created_from_product_id?: string | null
          custom_field_1?: string | null
          custom_field_2?: string | null
          custom_field_3?: string | null
          custom_field_4?: string | null
          customer_note?: string | null
          danea_internal_id?: string | null
          danea_um?: string | null
          description?: string | null
          description_html?: string | null
          first_received_at?: string
          id?: string
          image_file_name?: string | null
          image_folder?: string | null
          is_managed?: boolean
          last_received_at?: string
          last_sync_run_id?: string | null
          library_image_id?: string | null
          link?: string | null
          notes?: string | null
          origin?: Database["public"]["Enums"]["product_origin"]
          prefer_library_image?: boolean
          price_unit_id?: string | null
          producer_name?: string | null
          product_type?: string | null
          publish_status?: Database["public"]["Enums"]["product_publish_status"]
          raw_payload?: Json | null
          size_um?: string | null
          stock_base_at?: string | null
          stock_unit_id?: string | null
          subcategory?: string | null
          subcategory_levels?: string[] | null
          supplier_code?: string | null
          supplier_name?: string | null
          supplier_name_changed_at?: string | null
          supplier_notes?: string | null
          supplier_previous_name?: string | null
          supplier_product_code?: string | null
          unpublished_at?: string | null
          updated_at?: string
          vat_class?: string | null
          vat_code?: string | null
          vat_description?: string | null
          vat_perc?: number | null
          weight_um?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_archive_id_fkey"
            columns: ["archive_id"]
            isOneToOne: false
            referencedRelation: "danea_archives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_last_sync_run_id_fkey"
            columns: ["last_sync_run_id"]
            isOneToOne: false
            referencedRelation: "danea_sync_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_library_image_id_fkey"
            columns: ["library_image_id"]
            isOneToOne: false
            referencedRelation: "shared_product_images"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_price_unit_id_fkey"
            columns: ["price_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_stock_unit_id_fkey"
            columns: ["stock_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          first_name: string | null
          id: string
          last_name: string | null
          phone: string | null
          status: Database["public"]["Enums"]["entity_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          phone?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          phone?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      purchase_deliveries: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          company_id: string
          created_at: string
          declared_at: string | null
          declared_by: string | null
          declared_by_name: string | null
          id: string
          notes: string | null
          order_id: string
          origin: Database["public"]["Enums"]["purchase_delivery_origin"]
          sequence: number
          status: Database["public"]["Enums"]["purchase_delivery_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          company_id: string
          created_at?: string
          declared_at?: string | null
          declared_by?: string | null
          declared_by_name?: string | null
          id?: string
          notes?: string | null
          order_id: string
          origin: Database["public"]["Enums"]["purchase_delivery_origin"]
          sequence: number
          status?: Database["public"]["Enums"]["purchase_delivery_status"]
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          company_id?: string
          created_at?: string
          declared_at?: string | null
          declared_by?: string | null
          declared_by_name?: string | null
          id?: string
          notes?: string | null
          order_id?: string
          origin?: Database["public"]["Enums"]["purchase_delivery_origin"]
          sequence?: number
          status?: Database["public"]["Enums"]["purchase_delivery_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_deliveries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_deliveries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_delivery_disputes: {
        Row: {
          company_id: string
          created_at: string
          delivery_item_id: string
          id: string
          notes: string | null
          opened_at: string
          opened_by: string | null
          reason: Database["public"]["Enums"]["purchase_dispute_reason"]
          resolution_notes: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["purchase_dispute_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          delivery_item_id: string
          id?: string
          notes?: string | null
          opened_at?: string
          opened_by?: string | null
          reason: Database["public"]["Enums"]["purchase_dispute_reason"]
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["purchase_dispute_status"]
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          delivery_item_id?: string
          id?: string
          notes?: string | null
          opened_at?: string
          opened_by?: string | null
          reason?: Database["public"]["Enums"]["purchase_dispute_reason"]
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["purchase_dispute_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_delivery_disputes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_delivery_disputes_delivery_item_id_fkey"
            columns: ["delivery_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_delivery_items"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_delivery_items: {
        Row: {
          accepted_purchase_quantity: number | null
          accepted_quantity: number | null
          company_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          declared_alt_description: string | null
          declared_expiry: string | null
          declared_gross_weight: number | null
          declared_net_weight: number | null
          declared_producer: string | null
          declared_producer_lot: string | null
          declared_purchase_quantity: number | null
          declared_quantity: number | null
          declared_tare_weight: number | null
          declared_unit_price: number | null
          declared_weight: number | null
          delivery_id: string
          id: string
          line_notes: string | null
          line_type: Database["public"]["Enums"]["purchase_delivery_line_type"]
          missing_reason: string | null
          order_item_id: string | null
          product_id: string
          purchase_unit_code: string | null
          purchase_unit_id: string | null
          replaces_order_item_id: string | null
          status: Database["public"]["Enums"]["purchase_delivery_line_status"]
          unit_code: string | null
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_purchase_quantity?: number | null
          accepted_quantity?: number | null
          company_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          declared_alt_description?: string | null
          declared_expiry?: string | null
          declared_gross_weight?: number | null
          declared_net_weight?: number | null
          declared_producer?: string | null
          declared_producer_lot?: string | null
          declared_purchase_quantity?: number | null
          declared_quantity?: number | null
          declared_tare_weight?: number | null
          declared_unit_price?: number | null
          declared_weight?: number | null
          delivery_id: string
          id?: string
          line_notes?: string | null
          line_type?: Database["public"]["Enums"]["purchase_delivery_line_type"]
          missing_reason?: string | null
          order_item_id?: string | null
          product_id: string
          purchase_unit_code?: string | null
          purchase_unit_id?: string | null
          replaces_order_item_id?: string | null
          status?: Database["public"]["Enums"]["purchase_delivery_line_status"]
          unit_code?: string | null
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          accepted_purchase_quantity?: number | null
          accepted_quantity?: number | null
          company_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          declared_alt_description?: string | null
          declared_expiry?: string | null
          declared_gross_weight?: number | null
          declared_net_weight?: number | null
          declared_producer?: string | null
          declared_producer_lot?: string | null
          declared_purchase_quantity?: number | null
          declared_quantity?: number | null
          declared_tare_weight?: number | null
          declared_unit_price?: number | null
          declared_weight?: number | null
          delivery_id?: string
          id?: string
          line_notes?: string | null
          line_type?: Database["public"]["Enums"]["purchase_delivery_line_type"]
          missing_reason?: string | null
          order_item_id?: string | null
          product_id?: string
          purchase_unit_code?: string | null
          purchase_unit_id?: string | null
          replaces_order_item_id?: string | null
          status?: Database["public"]["Enums"]["purchase_delivery_line_status"]
          unit_code?: string | null
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_delivery_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_delivery_items_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "purchase_deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_delivery_items_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_delivery_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_delivery_items_purchase_unit_id_fkey"
            columns: ["purchase_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_delivery_items_replaces_order_item_id_fkey"
            columns: ["replaces_order_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_delivery_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_delivery_line_events: {
        Row: {
          actor_label: string | null
          actor_user_id: string | null
          company_id: string
          created_at: string
          delivery_item_id: string
          event_type: Database["public"]["Enums"]["delivery_line_event_type"]
          id: string
          new_quantity: number | null
          notes: string | null
          previous_quantity: number | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          actor_label?: string | null
          actor_user_id?: string | null
          company_id: string
          created_at?: string
          delivery_item_id: string
          event_type: Database["public"]["Enums"]["delivery_line_event_type"]
          id?: string
          new_quantity?: number | null
          notes?: string | null
          previous_quantity?: number | null
          reason?: string | null
        }
        Update: {
          actor_label?: string | null
          actor_user_id?: string | null
          company_id?: string
          created_at?: string
          delivery_item_id?: string
          event_type?: Database["public"]["Enums"]["delivery_line_event_type"]
          id?: string
          new_quantity?: number | null
          notes?: string | null
          previous_quantity?: number | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "purchase_delivery_line_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_delivery_line_events_delivery_item_id_fkey"
            columns: ["delivery_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_delivery_items"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_order_auto_close_issues: {
        Row: {
          buyer_company_id: string
          dismissed_at: string | null
          dismissed_by: string | null
          dismissed_reason: string | null
          first_detected_at: string
          last_checked_at: string
          order_id: string
          reason: string
          resolved_at: string | null
          seller_company_id: string
        }
        ComputedFields: never
        Insert: {
          buyer_company_id: string
          dismissed_at?: string | null
          dismissed_by?: string | null
          dismissed_reason?: string | null
          first_detected_at?: string
          last_checked_at?: string
          order_id: string
          reason: string
          resolved_at?: string | null
          seller_company_id: string
        }
        Update: {
          buyer_company_id?: string
          dismissed_at?: string | null
          dismissed_by?: string | null
          dismissed_reason?: string | null
          first_detected_at?: string
          last_checked_at?: string
          order_id?: string
          reason?: string
          resolved_at?: string | null
          seller_company_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_auto_close_issues_buyer_company_id_fkey"
            columns: ["buyer_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_auto_close_issues_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_auto_close_issues_seller_company_id_fkey"
            columns: ["seller_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_order_change_requests: {
        Row: {
          buyer_company_id: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          id: string
          note: string
          order_id: string
          requested_at: string
          requested_by: string | null
          seller_company_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          buyer_company_id: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          note: string
          order_id: string
          requested_at?: string
          requested_by?: string | null
          seller_company_id: string
          status?: string
        }
        Update: {
          buyer_company_id?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          note?: string
          order_id?: string
          requested_at?: string
          requested_by?: string | null
          seller_company_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_change_requests_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_order_changes: {
        Row: {
          buyer_company_id: string
          changed_at: string
          changed_by: string | null
          field: string
          id: string
          item_id: string | null
          label: string | null
          new_value: string | null
          old_value: string | null
          order_id: string
          seller_company_id: string | null
        }
        ComputedFields: never
        Insert: {
          buyer_company_id: string
          changed_at?: string
          changed_by?: string | null
          field: string
          id?: string
          item_id?: string | null
          label?: string | null
          new_value?: string | null
          old_value?: string | null
          order_id: string
          seller_company_id?: string | null
        }
        Update: {
          buyer_company_id?: string
          changed_at?: string
          changed_by?: string | null
          field?: string
          id?: string
          item_id?: string | null
          label?: string | null
          new_value?: string | null
          old_value?: string | null
          order_id?: string
          seller_company_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_changes_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_order_items: {
        Row: {
          company_id: string
          conversion_factor: number | null
          conversion_mode: string | null
          created_at: string
          id: string
          notes: string | null
          order_id: string
          ordered_quantity: number | null
          package_id: string | null
          previous_quantity: number | null
          price_unit_code: string | null
          price_unit_id: string | null
          product_code: string | null
          product_id: string
          product_name: string | null
          product_supplier_link_id: string | null
          purchase_quantity: number | null
          purchase_unit_code: string | null
          purchase_unit_id: string | null
          source_assignment_id: string | null
          stock_unit_id: string | null
          supplier_product_code: string | null
          unit_code: string | null
          unit_cost: number | null
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          conversion_factor?: number | null
          conversion_mode?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          order_id: string
          ordered_quantity?: number | null
          package_id?: string | null
          previous_quantity?: number | null
          price_unit_code?: string | null
          price_unit_id?: string | null
          product_code?: string | null
          product_id: string
          product_name?: string | null
          product_supplier_link_id?: string | null
          purchase_quantity?: number | null
          purchase_unit_code?: string | null
          purchase_unit_id?: string | null
          source_assignment_id?: string | null
          stock_unit_id?: string | null
          supplier_product_code?: string | null
          unit_code?: string | null
          unit_cost?: number | null
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          conversion_factor?: number | null
          conversion_mode?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          order_id?: string
          ordered_quantity?: number | null
          package_id?: string | null
          previous_quantity?: number | null
          price_unit_code?: string | null
          price_unit_id?: string | null
          product_code?: string | null
          product_id?: string
          product_name?: string | null
          product_supplier_link_id?: string | null
          purchase_quantity?: number | null
          purchase_unit_code?: string | null
          purchase_unit_id?: string | null
          source_assignment_id?: string | null
          stock_unit_id?: string | null
          supplier_product_code?: string | null
          unit_code?: string | null
          unit_cost?: number | null
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "product_stock_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_price_unit_id_fkey"
            columns: ["price_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_product_supplier_link_id_fkey"
            columns: ["product_supplier_link_id"]
            isOneToOne: false
            referencedRelation: "product_supplier_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_purchase_unit_id_fkey"
            columns: ["purchase_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_source_assignment_id_fkey"
            columns: ["source_assignment_id"]
            isOneToOne: false
            referencedRelation: "shopping_list_item_suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_stock_unit_id_fkey"
            columns: ["stock_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_order_share_links: {
        Row: {
          access_count: number
          company_id: string
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          last_access_at: string | null
          order_id: string
          recipient_label: string | null
          revoked_at: string | null
          token_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_count?: number
          company_id: string
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          last_access_at?: string | null
          order_id: string
          recipient_label?: string | null
          revoked_at?: string | null
          token_hash: string
          updated_at?: string
        }
        Update: {
          access_count?: number
          company_id?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          last_access_at?: string | null
          order_id?: string
          recipient_label?: string | null
          revoked_at?: string | null
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_share_links_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_share_links_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          archive_id: string
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          closed_at: string | null
          company_id: string
          created_at: string
          created_by: string | null
          customer_modified_at: string | null
          danea_export_id: string | null
          danea_exported_at: string | null
          danea_exported_station_id: string | null
          danea_number: number | null
          danea_number_seller_id: string | null
          delivery_address_text: string | null
          delivery_date: string | null
          delivery_time_from: string | null
          delivery_time_to: string | null
          destination_address_id: string | null
          destination_location_id: string
          generation_key: string | null
          id: string
          notes: string | null
          number: string
          origin: string
          preparation_delivery_override: Json | null
          relation_id: string | null
          seen_by_supplier_at: string | null
          seen_by_supplier_by: string | null
          send_channel: string | null
          send_status: string
          sent_at: string | null
          shopping_list_id: string | null
          source_document_id: string | null
          status: Database["public"]["Enums"]["purchase_order_status"]
          supplier_notes: string | null
          supplier_record_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archive_id: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          closed_at?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_modified_at?: string | null
          danea_export_id?: string | null
          danea_exported_at?: string | null
          danea_exported_station_id?: string | null
          danea_number?: number | null
          danea_number_seller_id?: string | null
          delivery_address_text?: string | null
          delivery_date?: string | null
          delivery_time_from?: string | null
          delivery_time_to?: string | null
          destination_address_id?: string | null
          destination_location_id: string
          generation_key?: string | null
          id?: string
          notes?: string | null
          number: string
          origin?: string
          preparation_delivery_override?: Json | null
          relation_id?: string | null
          seen_by_supplier_at?: string | null
          seen_by_supplier_by?: string | null
          send_channel?: string | null
          send_status?: string
          sent_at?: string | null
          shopping_list_id?: string | null
          source_document_id?: string | null
          status?: Database["public"]["Enums"]["purchase_order_status"]
          supplier_notes?: string | null
          supplier_record_id: string
          updated_at?: string
        }
        Update: {
          archive_id?: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          closed_at?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_modified_at?: string | null
          danea_export_id?: string | null
          danea_exported_at?: string | null
          danea_exported_station_id?: string | null
          danea_number?: number | null
          danea_number_seller_id?: string | null
          delivery_address_text?: string | null
          delivery_date?: string | null
          delivery_time_from?: string | null
          delivery_time_to?: string | null
          destination_address_id?: string | null
          destination_location_id?: string
          generation_key?: string | null
          id?: string
          notes?: string | null
          number?: string
          origin?: string
          preparation_delivery_override?: Json | null
          relation_id?: string | null
          seen_by_supplier_at?: string | null
          seen_by_supplier_by?: string | null
          send_channel?: string | null
          send_status?: string
          sent_at?: string | null
          shopping_list_id?: string | null
          source_document_id?: string | null
          status?: Database["public"]["Enums"]["purchase_order_status"]
          supplier_notes?: string | null
          supplier_record_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_archive_id_fkey"
            columns: ["archive_id"]
            isOneToOne: false
            referencedRelation: "danea_archives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_danea_number_seller_id_fkey"
            columns: ["danea_number_seller_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_destination_address_id_fkey"
            columns: ["destination_address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_destination_location_id_fkey"
            columns: ["destination_location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_relation_id_fkey"
            columns: ["relation_id"]
            isOneToOne: false
            referencedRelation: "supplier_customer_relations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_shopping_list_id_fkey"
            columns: ["shopping_list_id"]
            isOneToOne: false
            referencedRelation: "shopping_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_source_document_id_fkey"
            columns: ["source_document_id"]
            isOneToOne: false
            referencedRelation: "supplier_delivery_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_supplier_record_id_fkey"
            columns: ["supplier_record_id"]
            isOneToOne: false
            referencedRelation: "supplier_records"
            referencedColumns: ["id"]
          },
        ]
      }
      push_activation: {
        Row: {
          events_from: string
          id: boolean
          sending_enabled_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          events_from?: string
          id?: boolean
          sending_enabled_at?: string | null
          updated_at?: string
        }
        Update: {
          events_from?: string
          id?: boolean
          sending_enabled_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      push_deliveries: {
        Row: {
          attempts: number
          company_id: string
          created_at: string
          device_id: string
          error_code: string | null
          event_id: string | null
          id: string
          kind: string
          lease_until: string | null
          next_attempt_at: string
          sent_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          company_id: string
          created_at?: string
          device_id: string
          error_code?: string | null
          event_id?: string | null
          id?: string
          kind?: string
          lease_until?: string | null
          next_attempt_at?: string
          sent_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          attempts?: number
          company_id?: string
          created_at?: string
          device_id?: string
          error_code?: string | null
          event_id?: string | null
          id?: string
          kind?: string
          lease_until?: string | null
          next_attempt_at?: string
          sent_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_deliveries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_deliveries_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "push_devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_deliveries_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "push_order_events"
            referencedColumns: ["id"]
          },
        ]
      }
      push_devices: {
        Row: {
          company_id: string
          created_at: string
          device_id: string
          enabled: boolean
          fcm_token: string | null
          id: string
          label: string
          last_seen_at: string
          platform: string
          revoked_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          device_id: string
          enabled?: boolean
          fcm_token?: string | null
          id?: string
          label: string
          last_seen_at?: string
          platform: string
          revoked_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          device_id?: string
          enabled?: boolean
          fcm_token?: string | null
          id?: string
          label?: string
          last_seen_at?: string
          platform?: string
          revoked_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_devices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      push_dispatch_secrets: {
        Row: {
          company_id: string
          delivery_id: string
          token_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          delivery_id: string
          token_hash: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          delivery_id?: string
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_dispatch_secrets_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_dispatch_secrets_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: true
            referencedRelation: "push_deliveries"
            referencedColumns: ["id"]
          },
        ]
      }
      push_order_events: {
        Row: {
          actor_user_id: string | null
          body: string
          company_id: string
          created_at: string
          event_key: string
          event_type: string
          id: string
          occurred_at: string
          order_id: string
          source: string
          title: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          body: string
          company_id: string
          created_at?: string
          event_key: string
          event_type: string
          id?: string
          occurred_at?: string
          order_id: string
          source: string
          title: string
        }
        Update: {
          actor_user_id?: string | null
          body?: string
          company_id?: string
          created_at?: string
          event_key?: string
          event_type?: string
          id?: string
          occurred_at?: string
          order_id?: string
          source?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_order_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      push_user_preferences: {
        Row: {
          company_id: string
          created_at: string
          enabled: boolean
          id: string
          switched_off_types: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          enabled?: boolean
          id?: string
          switched_off_types?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          enabled?: boolean
          id?: string
          switched_off_types?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_user_preferences_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      seller_price_info: {
        Row: {
          company_id: string
          created_at: string
          info_text: string | null
          last_price_update_at: string | null
          last_price_update_run_id: string | null
          last_price_update_source: string | null
          updated_at: string
          updated_by: string | null
          usual_update_time: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          info_text?: string | null
          last_price_update_at?: string | null
          last_price_update_run_id?: string | null
          last_price_update_source?: string | null
          updated_at?: string
          updated_by?: string | null
          usual_update_time?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          info_text?: string | null
          last_price_update_at?: string | null
          last_price_update_run_id?: string | null
          last_price_update_source?: string | null
          updated_at?: string
          updated_by?: string | null
          usual_update_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "seller_price_info_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      shared_image_categories: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          parent_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          parent_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          parent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shared_image_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "shared_image_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      shared_image_drafts: {
        Row: {
          byte_size: number
          category: string
          checksum_sha256: string
          created_at: string
          file_name: string
          id: string
          image_path: string
          name: string
          owner_user_id: string
          sector: string
          status: string
          subcategory: string
          tags: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          byte_size: number
          category?: string
          checksum_sha256: string
          created_at?: string
          file_name: string
          id?: string
          image_path: string
          name?: string
          owner_user_id: string
          sector?: string
          status?: string
          subcategory?: string
          tags?: string
          updated_at?: string
        }
        Update: {
          byte_size?: number
          category?: string
          checksum_sha256?: string
          created_at?: string
          file_name?: string
          id?: string
          image_path?: string
          name?: string
          owner_user_id?: string
          sector?: string
          status?: string
          subcategory?: string
          tags?: string
          updated_at?: string
        }
        Relationships: []
      }
      shared_product_image_versions: {
        Row: {
          byte_size: number
          checksum_sha256: string
          id: string
          image_id: string
          image_path: string
          replaced_at: string
          replaced_by: string
        }
        ComputedFields: never
        Insert: {
          byte_size: number
          checksum_sha256: string
          id?: string
          image_id: string
          image_path: string
          replaced_at?: string
          replaced_by: string
        }
        Update: {
          byte_size?: number
          checksum_sha256?: string
          id?: string
          image_id?: string
          image_path?: string
          replaced_at?: string
          replaced_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "shared_product_image_versions_image_id_fkey"
            columns: ["image_id"]
            isOneToOne: false
            referencedRelation: "shared_product_images"
            referencedColumns: ["id"]
          },
        ]
      }
      shared_product_images: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          byte_size: number
          category: string
          checksum_sha256: string
          created_at: string
          id: string
          image_path: string
          keywords: string[]
          name: string
          sector: string | null
          subcategory: string | null
          updated_at: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          byte_size: number
          category: string
          checksum_sha256: string
          created_at?: string
          id?: string
          image_path: string
          keywords?: string[]
          name: string
          sector?: string | null
          subcategory?: string | null
          updated_at?: string
          uploaded_by: string
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          byte_size?: number
          category?: string
          checksum_sha256?: string
          created_at?: string
          id?: string
          image_path?: string
          keywords?: string[]
          name?: string
          sector?: string | null
          subcategory?: string | null
          updated_at?: string
          uploaded_by?: string
        }
        Relationships: []
      }
      shopping_list_direct_purchases: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          direct_purchase_doc_id: string | null
          direct_purchase_item_id: string | null
          id: string
          item_id: string | null
          list_id: string
          notes: string | null
          origin: string
          product_code: string | null
          product_id: string | null
          product_name: string
          quantity: number | null
          reason: string | null
          unit_code: string | null
          unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          direct_purchase_doc_id?: string | null
          direct_purchase_item_id?: string | null
          id?: string
          item_id?: string | null
          list_id: string
          notes?: string | null
          origin: string
          product_code?: string | null
          product_id?: string | null
          product_name: string
          quantity?: number | null
          reason?: string | null
          unit_code?: string | null
          unit_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          direct_purchase_doc_id?: string | null
          direct_purchase_item_id?: string | null
          id?: string
          item_id?: string | null
          list_id?: string
          notes?: string | null
          origin?: string
          product_code?: string | null
          product_id?: string | null
          product_name?: string
          quantity?: number | null
          reason?: string | null
          unit_code?: string | null
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shopping_list_direct_purchases_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_direct_purchases_direct_purchase_doc_id_fkey"
            columns: ["direct_purchase_doc_id"]
            isOneToOne: false
            referencedRelation: "direct_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_direct_purchases_direct_purchase_item_id_fkey"
            columns: ["direct_purchase_item_id"]
            isOneToOne: true
            referencedRelation: "direct_purchase_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_direct_purchases_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "shopping_list_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_direct_purchases_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "shopping_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_direct_purchases_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_direct_purchases_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      shopping_list_item_suppliers: {
        Row: {
          assigned_quantity: number | null
          company_id: string
          conversion_factor: number | null
          conversion_mode: string | null
          conversion_type:
            | Database["public"]["Enums"]["sale_conversion_type"]
            | null
          coverage_confirmed_at: string | null
          coverage_confirmed_by: string | null
          coverage_quantity: number | null
          coverage_unit_code: string | null
          created_at: string
          created_by: string | null
          deselected_at: string | null
          deselected_by: string | null
          id: string
          is_selected: boolean
          item_id: string
          min_warning_accepted: boolean
          min_warning_accepted_at: string | null
          min_warning_accepted_by: string | null
          notes: string | null
          package_id: string | null
          product_supplier_link_id: string
          purchase_quantity: number | null
          purchase_unit_code: string | null
          purchase_unit_id: string | null
          stock_unit_id: string | null
          supplier_record_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_quantity?: number | null
          company_id: string
          conversion_factor?: number | null
          conversion_mode?: string | null
          conversion_type?:
            | Database["public"]["Enums"]["sale_conversion_type"]
            | null
          coverage_confirmed_at?: string | null
          coverage_confirmed_by?: string | null
          coverage_quantity?: number | null
          coverage_unit_code?: string | null
          created_at?: string
          created_by?: string | null
          deselected_at?: string | null
          deselected_by?: string | null
          id?: string
          is_selected?: boolean
          item_id: string
          min_warning_accepted?: boolean
          min_warning_accepted_at?: string | null
          min_warning_accepted_by?: string | null
          notes?: string | null
          package_id?: string | null
          product_supplier_link_id: string
          purchase_quantity?: number | null
          purchase_unit_code?: string | null
          purchase_unit_id?: string | null
          stock_unit_id?: string | null
          supplier_record_id: string
          updated_at?: string
        }
        Update: {
          assigned_quantity?: number | null
          company_id?: string
          conversion_factor?: number | null
          conversion_mode?: string | null
          conversion_type?:
            | Database["public"]["Enums"]["sale_conversion_type"]
            | null
          coverage_confirmed_at?: string | null
          coverage_confirmed_by?: string | null
          coverage_quantity?: number | null
          coverage_unit_code?: string | null
          created_at?: string
          created_by?: string | null
          deselected_at?: string | null
          deselected_by?: string | null
          id?: string
          is_selected?: boolean
          item_id?: string
          min_warning_accepted?: boolean
          min_warning_accepted_at?: string | null
          min_warning_accepted_by?: string | null
          notes?: string | null
          package_id?: string | null
          product_supplier_link_id?: string
          purchase_quantity?: number | null
          purchase_unit_code?: string | null
          purchase_unit_id?: string | null
          stock_unit_id?: string | null
          supplier_record_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shopping_list_item_suppliers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_item_suppliers_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "shopping_list_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_item_suppliers_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "product_stock_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_item_suppliers_product_supplier_link_id_fkey"
            columns: ["product_supplier_link_id"]
            isOneToOne: false
            referencedRelation: "product_supplier_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_item_suppliers_purchase_unit_id_fkey"
            columns: ["purchase_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_item_suppliers_stock_unit_id_fkey"
            columns: ["stock_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_item_suppliers_supplier_record_id_fkey"
            columns: ["supplier_record_id"]
            isOneToOne: false
            referencedRelation: "supplier_records"
            referencedColumns: ["id"]
          },
        ]
      }
      shopping_list_items: {
        Row: {
          change_reason: string | null
          company_id: string
          created_at: string
          created_by: string | null
          decided_at: string | null
          decided_by: string | null
          decided_quantity: number | null
          decided_unit_code: string | null
          decided_unit_id: string | null
          direct_purchase_id: string | null
          excluded_at: string | null
          excluded_by: string | null
          exclusion_reason: string | null
          id: string
          inventory_changed_at: string | null
          inventory_previous_quantity: number | null
          list_id: string
          manual_purchase_done_at: string | null
          manual_purchase_done_by: string | null
          manual_purchase_quantity: number | null
          manual_purchase_unit_code: string | null
          manual_purchase_unit_id: string | null
          notes: string | null
          origin: Database["public"]["Enums"]["shopping_list_item_origin"]
          product_id: string
          purchase_mode: string
          quantity_locked_at: string | null
          quantity_locked_by: string | null
          quantity_set_at: string | null
          snapshot_available: number | null
          snapshot_min_stock: number | null
          snapshot_needed: number | null
          snapshot_order_multiple: number | null
          snapshot_raw_need: number | null
          suggested_quantity: number | null
          unit_code: string | null
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          change_reason?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decided_quantity?: number | null
          decided_unit_code?: string | null
          decided_unit_id?: string | null
          direct_purchase_id?: string | null
          excluded_at?: string | null
          excluded_by?: string | null
          exclusion_reason?: string | null
          id?: string
          inventory_changed_at?: string | null
          inventory_previous_quantity?: number | null
          list_id: string
          manual_purchase_done_at?: string | null
          manual_purchase_done_by?: string | null
          manual_purchase_quantity?: number | null
          manual_purchase_unit_code?: string | null
          manual_purchase_unit_id?: string | null
          notes?: string | null
          origin?: Database["public"]["Enums"]["shopping_list_item_origin"]
          product_id: string
          purchase_mode?: string
          quantity_locked_at?: string | null
          quantity_locked_by?: string | null
          quantity_set_at?: string | null
          snapshot_available?: number | null
          snapshot_min_stock?: number | null
          snapshot_needed?: number | null
          snapshot_order_multiple?: number | null
          snapshot_raw_need?: number | null
          suggested_quantity?: number | null
          unit_code?: string | null
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          change_reason?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decided_quantity?: number | null
          decided_unit_code?: string | null
          decided_unit_id?: string | null
          direct_purchase_id?: string | null
          excluded_at?: string | null
          excluded_by?: string | null
          exclusion_reason?: string | null
          id?: string
          inventory_changed_at?: string | null
          inventory_previous_quantity?: number | null
          list_id?: string
          manual_purchase_done_at?: string | null
          manual_purchase_done_by?: string | null
          manual_purchase_quantity?: number | null
          manual_purchase_unit_code?: string | null
          manual_purchase_unit_id?: string | null
          notes?: string | null
          origin?: Database["public"]["Enums"]["shopping_list_item_origin"]
          product_id?: string
          purchase_mode?: string
          quantity_locked_at?: string | null
          quantity_locked_by?: string | null
          quantity_set_at?: string | null
          snapshot_available?: number | null
          snapshot_min_stock?: number | null
          snapshot_needed?: number | null
          snapshot_order_multiple?: number | null
          snapshot_raw_need?: number | null
          suggested_quantity?: number | null
          unit_code?: string | null
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shopping_list_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_items_decided_unit_id_fkey"
            columns: ["decided_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_items_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "shopping_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_items_manual_purchase_unit_id_fkey"
            columns: ["manual_purchase_unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      shopping_lists: {
        Row: {
          archive_id: string
          closed_at: string | null
          company_id: string
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          delivery_address_id: string | null
          delivery_address_text: string | null
          delivery_date: string | null
          delivery_time_from: string | null
          delivery_time_to: string | null
          general_notes: string | null
          id: string
          name: string
          notes: string | null
          number: string | null
          status: Database["public"]["Enums"]["shopping_list_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archive_id: string
          closed_at?: string | null
          company_id: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          delivery_address_id?: string | null
          delivery_address_text?: string | null
          delivery_date?: string | null
          delivery_time_from?: string | null
          delivery_time_to?: string | null
          general_notes?: string | null
          id?: string
          name: string
          notes?: string | null
          number?: string | null
          status?: Database["public"]["Enums"]["shopping_list_status"]
          updated_at?: string
        }
        Update: {
          archive_id?: string
          closed_at?: string | null
          company_id?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          delivery_address_id?: string | null
          delivery_address_text?: string | null
          delivery_date?: string | null
          delivery_time_from?: string | null
          delivery_time_to?: string | null
          general_notes?: string | null
          id?: string
          name?: string
          notes?: string | null
          number?: string | null
          status?: Database["public"]["Enums"]["shopping_list_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shopping_lists_archive_id_fkey"
            columns: ["archive_id"]
            isOneToOne: false
            referencedRelation: "danea_archives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_lists_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_lists_delivery_address_id_fkey"
            columns: ["delivery_address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_lot_reconciliations: {
        Row: {
          archive_id: string | null
          attributed_quantity: number
          company_id: string
          count_id: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          detected_difference: number
          id: string
          location_id: string
          notes: string | null
          product_id: string
          session_id: string | null
          status: Database["public"]["Enums"]["lot_reconciliation_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archive_id?: string | null
          attributed_quantity?: number
          company_id: string
          count_id?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          detected_difference: number
          id?: string
          location_id: string
          notes?: string | null
          product_id: string
          session_id?: string | null
          status?: Database["public"]["Enums"]["lot_reconciliation_status"]
          updated_at?: string
        }
        Update: {
          archive_id?: string | null
          attributed_quantity?: number
          company_id?: string
          count_id?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          detected_difference?: number
          id?: string
          location_id?: string
          notes?: string | null
          product_id?: string
          session_id?: string | null
          status?: Database["public"]["Enums"]["lot_reconciliation_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_lot_reconciliations_archive_id_fkey"
            columns: ["archive_id"]
            isOneToOne: false
            referencedRelation: "danea_archives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_lot_reconciliations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_lot_reconciliations_count_id_fkey"
            columns: ["count_id"]
            isOneToOne: false
            referencedRelation: "inventory_counts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_lot_reconciliations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_lot_reconciliations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_lot_reconciliations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "inventory_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_lots: {
        Row: {
          archive_id: string
          company_id: string
          created_at: string
          entered_at: string
          expiry_date: string | null
          goods_receipt_item_id: string
          id: string
          initial_quantity: number
          internal_code: string
          location_id: string
          notes: string | null
          producer_lot_code: string | null
          producer_name: string | null
          product_id: string
          product_supplier_link_id: string | null
          status: Database["public"]["Enums"]["stock_lot_status"]
          supplier_record_id: string | null
          unit_code: string | null
          unit_cost: number | null
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archive_id: string
          company_id: string
          created_at?: string
          entered_at?: string
          expiry_date?: string | null
          goods_receipt_item_id: string
          id?: string
          initial_quantity: number
          internal_code: string
          location_id: string
          notes?: string | null
          producer_lot_code?: string | null
          producer_name?: string | null
          product_id: string
          product_supplier_link_id?: string | null
          status?: Database["public"]["Enums"]["stock_lot_status"]
          supplier_record_id?: string | null
          unit_code?: string | null
          unit_cost?: number | null
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          archive_id?: string
          company_id?: string
          created_at?: string
          entered_at?: string
          expiry_date?: string | null
          goods_receipt_item_id?: string
          id?: string
          initial_quantity?: number
          internal_code?: string
          location_id?: string
          notes?: string | null
          producer_lot_code?: string | null
          producer_name?: string | null
          product_id?: string
          product_supplier_link_id?: string | null
          status?: Database["public"]["Enums"]["stock_lot_status"]
          supplier_record_id?: string | null
          unit_code?: string | null
          unit_cost?: number | null
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_lots_archive_id_fkey"
            columns: ["archive_id"]
            isOneToOne: false
            referencedRelation: "danea_archives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_lots_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_lots_goods_receipt_item_id_fkey"
            columns: ["goods_receipt_item_id"]
            isOneToOne: true
            referencedRelation: "goods_receipt_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_lots_link_fkey"
            columns: ["product_supplier_link_id", "company_id", "product_id"]
            isOneToOne: false
            referencedRelation: "product_supplier_links"
            referencedColumns: ["id", "company_id", "product_id"]
          },
          {
            foreignKeyName: "stock_lots_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_lots_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_lots_supplier_record_id_fkey"
            columns: ["supplier_record_id"]
            isOneToOne: false
            referencedRelation: "supplier_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_lots_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units_of_measure"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_customer_relations: {
        Row: {
          accepted_at: string | null
          buyer_company_id: string
          buyer_enabled: boolean
          created_at: string
          customer_record_id: string | null
          customer_record_match_required: boolean
          decided_at: string | null
          decided_by: string | null
          id: string
          internal_reference: string | null
          notes: string | null
          origin: Database["public"]["Enums"]["relation_origin"]
          requested_at: string
          requested_by: string | null
          seller_company_id: string
          seller_enabled: boolean
          status: Database["public"]["Enums"]["relation_status"]
          supplier_record_id: string | null
          supplier_record_match_required: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          buyer_company_id: string
          buyer_enabled?: boolean
          created_at?: string
          customer_record_id?: string | null
          customer_record_match_required?: boolean
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          internal_reference?: string | null
          notes?: string | null
          origin?: Database["public"]["Enums"]["relation_origin"]
          requested_at?: string
          requested_by?: string | null
          seller_company_id: string
          seller_enabled?: boolean
          status?: Database["public"]["Enums"]["relation_status"]
          supplier_record_id?: string | null
          supplier_record_match_required?: boolean
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          buyer_company_id?: string
          buyer_enabled?: boolean
          created_at?: string
          customer_record_id?: string | null
          customer_record_match_required?: boolean
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          internal_reference?: string | null
          notes?: string | null
          origin?: Database["public"]["Enums"]["relation_origin"]
          requested_at?: string
          requested_by?: string | null
          seller_company_id?: string
          seller_enabled?: boolean
          status?: Database["public"]["Enums"]["relation_status"]
          supplier_record_id?: string | null
          supplier_record_match_required?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "relations_buyer_fkey"
            columns: ["buyer_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_customer_relations_company_id_fkey"
            columns: ["seller_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_customer_relations_customer_record_id_fkey"
            columns: ["customer_record_id"]
            isOneToOne: false
            referencedRelation: "customer_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_customer_relations_supplier_record_id_fkey"
            columns: ["supplier_record_id"]
            isOneToOne: false
            referencedRelation: "supplier_records"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_delivery_document_ignores: {
        Row: {
          document_id: string
          ignored_at: string
          ignored_by: string
          seller_company_id: string
        }
        ComputedFields: never
        Insert: {
          document_id: string
          ignored_at?: string
          ignored_by: string
          seller_company_id: string
        }
        Update: {
          document_id?: string
          ignored_at?: string
          ignored_by?: string
          seller_company_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_delivery_document_ignores_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: true
            referencedRelation: "supplier_delivery_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_delivery_document_ignores_seller_company_id_fkey"
            columns: ["seller_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_delivery_documents: {
        Row: {
          buyer_company_id: string | null
          consegna_at: string | null
          consegna_registrata_at: string | null
          consegna_stato: string | null
          customer_code: string | null
          doc_date: string | null
          doc_number: string | null
          doc_type: string
          external_id: string
          has_lines_to_review: boolean
          id: string
          in_carico_at: string | null
          lines: NonNullable<Json>
          link_reason: string | null
          link_status: string
          notes_raw: string | null
          order_ref: string | null
          prepared_at: string | null
          purchase_order_id: string | null
          received_at: string
          seller_company_id: string
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buyer_company_id?: string | null
          consegna_at?: string | null
          consegna_registrata_at?: string | null
          consegna_stato?: string | null
          customer_code?: string | null
          doc_date?: string | null
          doc_number?: string | null
          doc_type: string
          external_id: string
          has_lines_to_review?: boolean
          id?: string
          in_carico_at?: string | null
          lines?: NonNullable<Json>
          link_reason?: string | null
          link_status?: string
          notes_raw?: string | null
          order_ref?: string | null
          prepared_at?: string | null
          purchase_order_id?: string | null
          received_at?: string
          seller_company_id: string
          source: string
          updated_at?: string
        }
        Update: {
          buyer_company_id?: string | null
          consegna_at?: string | null
          consegna_registrata_at?: string | null
          consegna_stato?: string | null
          customer_code?: string | null
          doc_date?: string | null
          doc_number?: string | null
          doc_type?: string
          external_id?: string
          has_lines_to_review?: boolean
          id?: string
          in_carico_at?: string | null
          lines?: NonNullable<Json>
          link_reason?: string | null
          link_status?: string
          notes_raw?: string | null
          order_ref?: string | null
          prepared_at?: string | null
          purchase_order_id?: string | null
          received_at?: string
          seller_company_id?: string
          source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_delivery_documents_buyer_company_id_fkey"
            columns: ["buyer_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_delivery_documents_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_delivery_documents_seller_company_id_fkey"
            columns: ["seller_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_price_observations: {
        Row: {
          company_id: string
          conversion_factor: number | null
          conversion_reference_um: string | null
          created_at: string
          currency: string
          gross_price: number | null
          id: string
          kind: Database["public"]["Enums"]["price_observation_kind"]
          last_seen_at: string
          net_price: number | null
          notes: string | null
          observed_at: string
          price_basis: Database["public"]["Enums"]["price_basis"]
          price_list_id: string | null
          price_list_number: number | null
          price_unit_code: string | null
          series_key: string
          source: Database["public"]["Enums"]["price_observation_source"]
          source_event_key: string | null
          source_ref_id: string | null
          source_ref_table: string | null
          supplier_company_id: string | null
          supplier_label: string | null
          supplier_product_id: string | null
          supplier_record_id: string | null
          supplier_reference: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          conversion_factor?: number | null
          conversion_reference_um?: string | null
          created_at?: string
          currency?: string
          gross_price?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["price_observation_kind"]
          last_seen_at?: string
          net_price?: number | null
          notes?: string | null
          observed_at?: string
          price_basis?: Database["public"]["Enums"]["price_basis"]
          price_list_id?: string | null
          price_list_number?: number | null
          price_unit_code?: string | null
          series_key: string
          source: Database["public"]["Enums"]["price_observation_source"]
          source_event_key?: string | null
          source_ref_id?: string | null
          source_ref_table?: string | null
          supplier_company_id?: string | null
          supplier_label?: string | null
          supplier_product_id?: string | null
          supplier_record_id?: string | null
          supplier_reference?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          conversion_factor?: number | null
          conversion_reference_um?: string | null
          created_at?: string
          currency?: string
          gross_price?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["price_observation_kind"]
          last_seen_at?: string
          net_price?: number | null
          notes?: string | null
          observed_at?: string
          price_basis?: Database["public"]["Enums"]["price_basis"]
          price_list_id?: string | null
          price_list_number?: number | null
          price_unit_code?: string | null
          series_key?: string
          source?: Database["public"]["Enums"]["price_observation_source"]
          source_event_key?: string | null
          source_ref_id?: string | null
          source_ref_table?: string | null
          supplier_company_id?: string | null
          supplier_label?: string | null
          supplier_product_id?: string | null
          supplier_record_id?: string | null
          supplier_reference?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_price_observations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_price_observations_supplier_company_id_fkey"
            columns: ["supplier_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_price_observations_supplier_product_id_fkey"
            columns: ["supplier_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_price_observations_supplier_record_id_fkey"
            columns: ["supplier_record_id"]
            isOneToOne: false
            referencedRelation: "supplier_records"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_price_series: {
        Row: {
          company_id: string
          comparable: boolean
          created_at: string
          current_currency: string | null
          current_gross_price: number | null
          current_net_price: number | null
          current_observation_id: string | null
          current_observed_at: string | null
          current_price_basis: Database["public"]["Enums"]["price_basis"] | null
          current_price_list_number: number | null
          current_price_unit_code: string | null
          current_source:
            | Database["public"]["Enums"]["price_observation_source"]
            | null
          delta_amount: number | null
          delta_percent: number | null
          direction: string
          id: string
          kind: Database["public"]["Enums"]["price_observation_kind"]
          last_seen_at: string
          observation_count: number
          previous_currency: string | null
          previous_gross_price: number | null
          previous_net_price: number | null
          previous_observation_id: string | null
          previous_observed_at: string | null
          previous_price_basis:
            | Database["public"]["Enums"]["price_basis"]
            | null
          previous_price_unit_code: string | null
          previous_source:
            | Database["public"]["Enums"]["price_observation_source"]
            | null
          product_id: string | null
          product_supplier_link_id: string | null
          series_key: string
          supplier_company_id: string | null
          supplier_label: string | null
          supplier_product_id: string | null
          supplier_record_id: string | null
          supplier_reference: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          comparable?: boolean
          created_at?: string
          current_currency?: string | null
          current_gross_price?: number | null
          current_net_price?: number | null
          current_observation_id?: string | null
          current_observed_at?: string | null
          current_price_basis?:
            | Database["public"]["Enums"]["price_basis"]
            | null
          current_price_list_number?: number | null
          current_price_unit_code?: string | null
          current_source?:
            | Database["public"]["Enums"]["price_observation_source"]
            | null
          delta_amount?: number | null
          delta_percent?: number | null
          direction?: string
          id?: string
          kind?: Database["public"]["Enums"]["price_observation_kind"]
          last_seen_at?: string
          observation_count?: number
          previous_currency?: string | null
          previous_gross_price?: number | null
          previous_net_price?: number | null
          previous_observation_id?: string | null
          previous_observed_at?: string | null
          previous_price_basis?:
            | Database["public"]["Enums"]["price_basis"]
            | null
          previous_price_unit_code?: string | null
          previous_source?:
            | Database["public"]["Enums"]["price_observation_source"]
            | null
          product_id?: string | null
          product_supplier_link_id?: string | null
          series_key: string
          supplier_company_id?: string | null
          supplier_label?: string | null
          supplier_product_id?: string | null
          supplier_record_id?: string | null
          supplier_reference?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          comparable?: boolean
          created_at?: string
          current_currency?: string | null
          current_gross_price?: number | null
          current_net_price?: number | null
          current_observation_id?: string | null
          current_observed_at?: string | null
          current_price_basis?:
            | Database["public"]["Enums"]["price_basis"]
            | null
          current_price_list_number?: number | null
          current_price_unit_code?: string | null
          current_source?:
            | Database["public"]["Enums"]["price_observation_source"]
            | null
          delta_amount?: number | null
          delta_percent?: number | null
          direction?: string
          id?: string
          kind?: Database["public"]["Enums"]["price_observation_kind"]
          last_seen_at?: string
          observation_count?: number
          previous_currency?: string | null
          previous_gross_price?: number | null
          previous_net_price?: number | null
          previous_observation_id?: string | null
          previous_observed_at?: string | null
          previous_price_basis?:
            | Database["public"]["Enums"]["price_basis"]
            | null
          previous_price_unit_code?: string | null
          previous_source?:
            | Database["public"]["Enums"]["price_observation_source"]
            | null
          product_id?: string | null
          product_supplier_link_id?: string | null
          series_key?: string
          supplier_company_id?: string | null
          supplier_label?: string | null
          supplier_product_id?: string | null
          supplier_record_id?: string | null
          supplier_reference?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_price_series_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_price_series_current_observation_id_fkey"
            columns: ["current_observation_id"]
            isOneToOne: false
            referencedRelation: "supplier_price_observations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_price_series_previous_observation_id_fkey"
            columns: ["previous_observation_id"]
            isOneToOne: false
            referencedRelation: "supplier_price_observations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_price_series_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_price_series_product_supplier_link_id_fkey"
            columns: ["product_supplier_link_id"]
            isOneToOne: false
            referencedRelation: "product_supplier_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_price_series_supplier_company_id_fkey"
            columns: ["supplier_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_price_series_supplier_product_id_fkey"
            columns: ["supplier_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_price_series_supplier_record_id_fkey"
            columns: ["supplier_record_id"]
            isOneToOne: false
            referencedRelation: "supplier_records"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_records: {
        Row: {
          address_line: string | null
          agent: string | null
          archive_id: string | null
          bank: string | null
          buyer_company_id: string
          city: string | null
          contact_name: string | null
          country: string | null
          created_at: string
          created_by: string | null
          credit_limit: string | null
          danea_extra: Json | null
          delivery_month_day: number | null
          delivery_weekdays: number[]
          discounts: string | null
          display_color: string | null
          email: string | null
          fax: string | null
          id: string
          internal_reference: string | null
          lead_time_days: number | null
          legal_name: string
          notes: string | null
          our_bank: string | null
          payment_terms: string | null
          pec: string | null
          phone: string | null
          postal_code: string | null
          province: string | null
          region: string | null
          sdi_admin_reference: string | null
          sdi_code: string | null
          status: Database["public"]["Enums"]["entity_status"]
          tax_code: string | null
          updated_at: string
          vat_normalized: string | null
          vat_number: string | null
        }
        ComputedFields: never
        Insert: {
          address_line?: string | null
          agent?: string | null
          archive_id?: string | null
          bank?: string | null
          buyer_company_id: string
          city?: string | null
          contact_name?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          credit_limit?: string | null
          danea_extra?: Json | null
          delivery_month_day?: number | null
          delivery_weekdays?: number[]
          discounts?: string | null
          display_color?: string | null
          email?: string | null
          fax?: string | null
          id?: string
          internal_reference?: string | null
          lead_time_days?: number | null
          legal_name: string
          notes?: string | null
          our_bank?: string | null
          payment_terms?: string | null
          pec?: string | null
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          region?: string | null
          sdi_admin_reference?: string | null
          sdi_code?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          tax_code?: string | null
          updated_at?: string
          vat_normalized?: string | null
          vat_number?: string | null
        }
        Update: {
          address_line?: string | null
          agent?: string | null
          archive_id?: string | null
          bank?: string | null
          buyer_company_id?: string
          city?: string | null
          contact_name?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          credit_limit?: string | null
          danea_extra?: Json | null
          delivery_month_day?: number | null
          delivery_weekdays?: number[]
          discounts?: string | null
          display_color?: string | null
          email?: string | null
          fax?: string | null
          id?: string
          internal_reference?: string | null
          lead_time_days?: number | null
          legal_name?: string
          notes?: string | null
          our_bank?: string | null
          payment_terms?: string | null
          pec?: string | null
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          region?: string | null
          sdi_admin_reference?: string | null
          sdi_code?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          tax_code?: string | null
          updated_at?: string
          vat_normalized?: string | null
          vat_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_records_archive_id_fkey"
            columns: ["archive_id"]
            isOneToOne: false
            referencedRelation: "danea_archives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_records_buyer_company_id_fkey"
            columns: ["buyer_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      tom_command_log: {
        Row: {
          card_key: string | null
          command: Json | null
          company_id: string
          created_at: string
          id: string
          outcome: string
          page: string
          tom_session_id: string
          transcript: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_key?: string | null
          command?: Json | null
          company_id: string
          created_at?: string
          id?: string
          outcome: string
          page: string
          tom_session_id: string
          transcript?: string | null
          user_id: string
        }
        Update: {
          card_key?: string | null
          command?: Json | null
          company_id?: string
          created_at?: string
          id?: string
          outcome?: string
          page?: string
          tom_session_id?: string
          transcript?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tom_command_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tom_command_log_tom_session_id_fkey"
            columns: ["tom_session_id"]
            isOneToOne: false
            referencedRelation: "tom_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      tom_sessions: {
        Row: {
          company_id: string
          id: string
          inventory_session_id: string | null
          page: string
          phrase_count: number
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          id?: string
          inventory_session_id?: string | null
          page: string
          phrase_count?: number
          started_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          id?: string
          inventory_session_id?: string | null
          page?: string
          phrase_count?: number
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tom_sessions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tom_sessions_inventory_session_id_fkey"
            columns: ["inventory_session_id"]
            isOneToOne: false
            referencedRelation: "inventory_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      units_of_measure: {
        Row: {
          allows_decimals: boolean
          code: string
          company_id: string
          created_at: string
          created_by: string | null
          description: string
          id: string
          status: Database["public"]["Enums"]["entity_status"]
          updated_at: string
          usage: Database["public"]["Enums"]["unit_usage"]
        }
        ComputedFields: never
        Insert: {
          allows_decimals?: boolean
          code: string
          company_id: string
          created_at?: string
          created_by?: string | null
          description: string
          id?: string
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
          usage?: Database["public"]["Enums"]["unit_usage"]
        }
        Update: {
          allows_decimals?: boolean
          code?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
          usage?: Database["public"]["Enums"]["unit_usage"]
        }
        Relationships: [
          {
            foreignKeyName: "units_of_measure_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_grid_preferences: {
        Row: {
          columns: NonNullable<Json>
          created_at: string
          device_class: string
          grid_key: string
          id: string
          sort: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          columns?: NonNullable<Json>
          created_at?: string
          device_class: string
          grid_key: string
          id?: string
          sort?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          columns?: NonNullable<Json>
          created_at?: string
          device_class?: string
          grid_key?: string
          id?: string
          sort?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_home_preferences: {
        Row: {
          company_id: string
          created_at: string
          layout: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          layout?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          layout?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_home_preferences_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_navigation_preferences: {
        Row: {
          company_id: string
          created_at: string
          dashboard_items: NonNullable<Json>
          id: string
          sidebar_items: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          dashboard_items?: NonNullable<Json>
          id?: string
          sidebar_items?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          dashboard_items?: NonNullable<Json>
          id?: string
          sidebar_items?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_navigation_preferences_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _account_email_change_follow_links: {
        Args: {
          _req: Omit<
            Database["public"]["Tables"]["account_email_change_requests"]["Row"],
            Database["public"]["Tables"]["account_email_change_requests"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      _account_email_change_log: {
        Args: {
          _action: string
          _req: Omit<
            Database["public"]["Tables"]["account_email_change_requests"]["Row"],
            Database["public"]["Tables"]["account_email_change_requests"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      _account_email_hash: { Args: { _token: string }; Returns: string }
      _account_email_mask: { Args: { _email: string }; Returns: string }
      _account_email_token: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      _assign_owner_if_sole_admin: {
        Args: { _company_id: string }
        Returns: boolean
      }
      _assignment_residual: {
        Args: { _assignment_id: string; _exclude_line_id?: string }
        Returns: number
      }
      _auto_close_issue_open: { Args: { _order_id: string }; Returns: boolean }
      _auto_close_receive_lines: { Args: { _order_id: string }; Returns: Json }
      _collaboration_lock: { Args: { _company_id: string }; Returns: undefined }
      _collaborator_invite_context_ok: {
        Args: { _company_id: string }
        Returns: boolean
      }
      _collaborator_owner_company: {
        Args: { _actor_member_id: string }
        Returns: string
      }
      _company_contab_codes: {
        Args: { _company_ids: string[] }
        Returns: {
          buyer_company_id: string
          code: string
          seller_company_id: string
        }[]
      }
      _company_unit_active: {
        Args: { _company_id: string; _unit_id: string }
        Returns: boolean
      }
      _contab_code_buyers: {
        Args: { _code: string; _seller: string }
        Returns: string[]
      }
      _contab_doc_label: {
        Args: {
          _data: string
          _numero: string
          _sottotipo: string
          _tipo: string
        }
        Returns: string
      }
      _contab_doc_uploaded: {
        Args: { _doc: string; _seller: string }
        Returns: undefined
      }
      _customer_link_new_company: {
        Args: { _item_id: string }
        Returns: string
      }
      _customer_link_set_owner: {
        Args: { _company_id: string; _user_id: string }
        Returns: boolean
      }
      _customer_link_target: { Args: { _record_id: string }; Returns: string }
      _danea_export_line_price: {
        Args: {
          _line_unit: string
          _relation_id: string
          _seller_company_id: string
          _seller_product_id: string
        }
        Returns: Json
      }
      _danea_export_lines_json: {
        Args: { _export_ids: string[]; _order_ids: string[] }
        Returns: Json
      }
      _danea_manual_orders_company: {
        Args: { _order_ids: string[] }
        Returns: string
      }
      _danea_needs_redownload: {
        Args: { _order_id: string; _seller: string }
        Returns: boolean
      }
      _danea_order_candidate: {
        Args: {
          _archive_id: string
          _fresh: boolean
          _order_id: string
          _seller: string
          _station_id: string
        }
        Returns: Json
      }
      _danea_order_content_signature: {
        Args: { _order_id: string; _seller: string }
        Returns: string
      }
      _danea_order_delivery: {
        Args: {
          _buyer_address_id: string
          _customer_record_id: string
          _seller_company_id: string
        }
        Returns: Json
      }
      _danea_order_incomplete: {
        Args: { _order_id: string; _seller: string }
        Returns: boolean
      }
      _danea_order_lines: {
        Args: { _legacy: boolean; _order_id: string; _seller: string }
        Returns: Json
      }
      _danea_order_station: {
        Args: { _station_id: string }
        Returns: {
          allowed_uses: string[]
          archive_id: string
          company_id: string
          created_at: string
          created_by: string | null
          detected_app_version: string | null
          detected_creator: string | null
          detected_default_price: number | null
          detected_image_folder: string | null
          detected_warehouse: string | null
          id: string
          last_auth_at: string | null
          last_auth_outcome: string | null
          last_success_at: string | null
          name: string
          password_hash: string
          password_salt: string
          status: Database["public"]["Enums"]["danea_connection_status"]
          updated_at: string
          username: string
        }
        SetofOptions: {
          from: "*"
          to: "danea_stations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _danea_snapshot_order_prices: {
        Args: {
          _export_id: string
          _manual_export_id: string
          _order_ids: string[]
          _price_list_updated_at: string
          _seller: string
        }
        Returns: Json
      }
      _delivery_open_core: {
        Args: {
          _actor_user_id: string
          _declared_by_name: string
          _order_id: string
          _origin: Database["public"]["Enums"]["purchase_delivery_origin"]
        }
        Returns: string
      }
      _delivery_set_item_core: {
        Args: {
          _actor_label: string
          _actor_user_id: string
          _declared_expiry: string
          _declared_producer: string
          _declared_producer_lot: string
          _declared_purchase_quantity?: number
          _declared_quantity: number
          _declared_weight: number
          _delivery_item_id: string
          _line_notes: string
          _missing_reason: string
        }
        Returns: string
      }
      _delivery_submit_core: {
        Args: {
          _actor_label: string
          _actor_user_id: string
          _delivery_id: string
          _notes: string
        }
        Returns: string
      }
      _direct_purchase_actor_ok: {
        Args: { _company_id: string }
        Returns: boolean
      }
      _enqueue_order_push: {
        Args: {
          _actor: string
          _occurred_at?: string
          _order_id: string
          _request_id?: string
          _source: string
          _type: string
        }
        Returns: string
      }
      _ensure_sole_supplier_preferred: {
        Args: { _product_id: string }
        Returns: boolean
      }
      _home_clean_layout: {
        Args: { _company_id: string; _layout: Json }
        Returns: Json
      }
      _home_customer_name: {
        Args: { _code: string; _company_id: string }
        Returns: string
      }
      _home_day_detail_core: {
        Args: { _member_id: string; _panel: string }
        Returns: Json
      }
      _home_day_summary_core: { Args: { _member_id: string }; Returns: Json }
      _home_delivery_rows: {
        Args: { _company_id: string; _day: string }
        Returns: {
          at: string
          category: string
          customer: string
          customer_code: string
          number: string
          state: string
        }[]
      }
      _home_period_range: {
        Args: { _period: string }
        Returns: {
          d_from: string
          d_to: string
        }[]
      }
      _home_pick: { Args: { _allowed: string[]; _value: Json }; Returns: Json }
      _home_top_products: {
        Args: {
          _company_id: string
          _from: string
          _limit: number
          _to: string
        }
        Returns: {
          code: string
          name: string
          pos: number
          qty: number
          um: string
          um_rank: number
          val: number
        }[]
      }
      _hopper_actor_is_admin: {
        Args: { _actor: string; _company_id: string }
        Returns: boolean
      }
      _hopper_default_station: {
        Args: { _actor: string; _company_id: string }
        Returns: string
      }
      _hopper_item_matches: {
        Args: { _company_id: string; _order_ids: string[] }
        Returns: {
          board_code: string
          hopper_id: string
          hopper_name: string
          item_id: string
          manual_reason: string
          order_id: string
          seller_code: string
          seller_description: string
        }[]
      }
      _hopper_item_matches_for: {
        Args: { _company_id: string; _order_ids: string[]; _station_id: string }
        Returns: {
          board_code: string
          hopper_id: string
          hopper_name: string
          item_id: string
          manual_reason: string
          order_id: string
          seller_code: string
          seller_description: string
        }[]
      }
      _hopper_member_name: { Args: { _member_id: string }; Returns: string }
      _incassi_auto_link: {
        Args: { _buyer: string; _code: string; _seller: string }
        Returns: string
      }
      _incassi_doc_relation: {
        Args: { _customer_code: string; _seller: string }
        Returns: string
      }
      _inventory_card_stock: {
        Args: { _link_id: string; _location_id: string; _product_id: string }
        Returns: {
          counted_at: string
          counted_by: string
          has_count: boolean
          quantity: number
        }[]
      }
      _is_active_platform_super: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      _link_active_list_usage: {
        Args: { _company_id: string; _link_id: string }
        Returns: Json
      }
      _link_units_fill_from_package: {
        Args: { _package_id: string }
        Returns: undefined
      }
      _order_preparation_stage: {
        Args: { _company_id: string; _order_ids: string[] }
        Returns: {
          danea_exported: boolean
          has_ddt: boolean
          hopper_eligible: boolean
          order_id: string
          stage: string
          taken_by_member_id: string
        }[]
      }
      _phone_order_catalog_actor: {
        Args: { _buyer: string; _seller?: string }
        Returns: boolean
      }
      _phone_order_customer_link: {
        Args: {
          _buyer: string
          _code: string
          _document_id: string
          _line: number
          _seller: string
          _um: string
        }
        Returns: string
      }
      _platform_consent_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      _platform_days: { Args: { _days: number }; Returns: number }
      _platform_min_companies: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      _platform_norm_name: { Args: { _name: string }; Returns: string }
      _platform_num: { Args: { _value: string }; Returns: number }
      _platform_orders: {
        Args: { _include_test: boolean }
        Returns: {
          buyer_id: string
          order_id: string
          seller_id: string
          sent_at: string
          sent_day: string
          supplier_record_id: string
        }[]
      }
      _platform_require_super: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      _preparation_can_manage_delivery: {
        Args: { _order_id: string }
        Returns: boolean
      }
      _preparation_delivery_text: {
        Args: { _original: string; _override: Json }
        Returns: string
      }
      _preparation_line_lots_json: {
        Args: { _added: boolean; _line_id: string }
        Returns: Json
      }
      _preparation_line_origin_context: {
        Args: { _added: boolean; _line_id: string; _order_id: string }
        Returns: {
          found: boolean
          product_id: string
          state: string
          unit_code: string
        }[]
      }
      _push_event_text: { Args: { _type: string }; Returns: string }
      _push_known_types: { Args: Record<PropertyKey, never>; Returns: string[] }
      _push_member_types: { Args: { _member_id: string }; Returns: string[] }
      _push_my_company: { Args: { _member_id: string }; Returns: string }
      _push_roles_for_type: {
        Args: { _type: string }
        Returns: Database["public"]["Enums"]["app_role"][]
      }
      _push_settings_json: {
        Args: { _company: string; _member_id: string }
        Returns: Json
      }
      _resolve_session_card: {
        Args: {
          _explicit: boolean
          _link_id: string
          _location_id: string
          _product_id: string
          _session_id: string
        }
        Returns: string
      }
      _scale_reading_json: { Args: { _scale_id: string }; Returns: Json }
      _shopping_current_list: { Args: { c: string }; Returns: Json }
      _shopping_list_close_plan: {
        Args: { _list_id: string }
        Returns: {
          item_id: string
          kind: string
          product_code: string
          product_id: string
          product_name: string
          quantity: number
          reason: string
          unit_code: string
          unit_id: string
        }[]
      }
      _shopping_list_order_facts: {
        Args: { _list_id: string }
        Returns: {
          done: boolean
          item_id: string
          order_state: string
        }[]
      }
      _shopping_list_try_complete: {
        Args: { _actor: string; _list_id: string }
        Returns: boolean
      }
      _system_receipt_company: {
        Args: { _company_id: string }
        Returns: boolean
      }
      _system_receipt_order: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      _tom_member_ok: {
        Args: { _company_id: string; _user_id: string }
        Returns: boolean
      }
      _touch_seller_price_update: {
        Args: {
          _at: string
          _company_id: string
          _run_id: string
          _source: string
        }
        Returns: undefined
      }
      _unit_offered_by_other_links: {
        Args: {
          _company_id: string
          _excluded_link_id: string
          _item_id: string
        }
        Returns: boolean
      }
      accept_collaborator_invitation: {
        Args: { _token: string }
        Returns: Json
      }
      accept_customer_invitation: {
        Args: { _buyer_company_id: string; _token: string }
        Returns: string
      }
      accept_invitation_code: {
        Args: { _buyer_company_id: string; _code: string }
        Returns: string
      }
      accept_invitation_row: {
        Args: { _buyer_company_id: string; _invitation_id: string }
        Returns: string
      }
      accept_invitation_with_new_company: {
        Args: {
          _address_line?: string
          _can_buy?: boolean
          _can_sell?: boolean
          _city?: string
          _delivery_address_line?: string
          _delivery_city?: string
          _delivery_notes?: string
          _delivery_postal_code?: string
          _delivery_province?: string
          _email?: string
          _legal_name: string
          _phone?: string
          _postal_code?: string
          _province?: string
          _tax_code?: string
          _token: string
          _vat_number?: string
        }
        Returns: string
      }
      accept_platform_consent: {
        Args: { _source: string; _text_version: string }
        Returns: string
      }
      accept_purchase_delivery: {
        Args: { _actor_user_id?: string; _delivery_id: string }
        Returns: string
      }
      account_email_change_preview: {
        Args: { _request_id: string; _token: string }
        Returns: Json
      }
      add_card_to_open_inventory: {
        Args: {
          _company_id: string
          _link_id?: string
          _location_id?: string
          _product_id: string
        }
        Returns: Json
      }
      add_catalog_item_to_open_inventory: {
        Args: {
          _company_id: string
          _location_id?: string
          _seller_company_id: string
          _seller_product_id: string
        }
        Returns: Json
      }
      add_catalog_product_to_own_products: {
        Args: {
          _actor_user_id?: string
          _buyer_company_id: string
          _conversion_factor?: number
          _own_product_id?: string
          _purchase_unit_id?: string
          _seller_company_id: string
          _seller_product_id: string
          _supplier_product_code?: string
        }
        Returns: Json
      }
      add_product_to_open_inventory: {
        Args: { _company_id: string; _product_id: string }
        Returns: Json
      }
      add_purchase_delivery_extra_item: {
        Args: {
          _actor_label?: string
          _declared_producer?: string
          _declared_producer_lot?: string
          _declared_quantity: number
          _delivery_id: string
          _line_notes?: string
          _line_type?: Database["public"]["Enums"]["purchase_delivery_line_type"]
          _product_id: string
          _replaces_order_item_id?: string
          _unit_code?: string
          _unit_id?: string
        }
        Returns: string
      }
      add_shopping_list_items: {
        Args: {
          _actor_user_id?: string
          _company_id: string
          _items: Json
          _list_id: string
          _replace_existing?: boolean
        }
        Returns: Json
      }
      address_has_partner_function: {
        Args: { _address_id: string }
        Returns: boolean
      }
      admin_companies_summary: {
        Args: { _company_ids?: string[]; _from: string; _to: string }
        Returns: Json
      }
      applicable_b2b_price: {
        Args: {
          _buyer_company_id: string
          _product_id: string
          _seller_company_id: string
        }
        Returns: {
          gross_price: number
          list_number: number
          net_price: number
        }[]
      }
      apply_invitation_price_list: {
        Args: { _invitation_id: string; _relation_id: string }
        Returns: undefined
      }
      apply_product_sale_unit_batch: {
        Args: {
          _actor_user_id?: string
          _boolean_value?: boolean
          _company_id: string
          _conversion_factor?: number
          _conversion_type?: string
          _operation: string
          _overwrite?: boolean
          _product_ids: string[]
          _unit_id: string
        }
        Returns: Json
      }
      archive_shared_product_image: {
        Args: { _archive: boolean; _id: string }
        Returns: undefined
      }
      assign_shopping_list_supplier: {
        Args: {
          _action: string
          _actor_user_id?: string
          _assigned_quantity?: number
          _assignment_id?: string
          _company_id: string
          _item_id: string
          _link_id?: string
          _manual_unit_code?: string
          _min_warning_accepted?: boolean
          _notes?: string
          _purchase_quantity?: number
          _purchase_unit_id?: string
        }
        Returns: string
      }
      associate_customer_records: {
        Args: { _color: string; _owner_email: string; _record_ids: string[] }
        Returns: string
      }
      auto_close_contab_document_request: {
        Args: { _documento_id: string }
        Returns: undefined
      }
      auto_close_delivered_orders: {
        Args: { _limit?: number; _only_order?: string }
        Returns: Json
      }
      available_buyers: {
        Args: Record<PropertyKey, never>
        Returns: {
          city: string
          id: string
          legal_name: string
          province: string
        }[]
      }
      available_suppliers: {
        Args: Record<PropertyKey, never>
        Returns: {
          city: string
          id: string
          legal_name: string
          province: string
        }[]
      }
      b2b_item_purchasable: {
        Args: {
          _buyer_company_id: string
          _product_id: string
          _seller_company_id: string
        }
        Returns: boolean
      }
      buyer_catalog_prices: {
        Args: { _product_ids: string[]; _seller_company_id: string }
        Returns: {
          gross_price: number
          list_number: number
          net_price: number
          product_id: string
        }[]
      }
      buyer_unpublished_favorites: {
        Args: { _buyer_company_id: string }
        Returns: {
          also_paused: boolean
          code: string
          description: string
          favorite_id: string
          favorites_count: number
          motivo: string
          product_id: string
          row_kind: string
          seller_company_id: string
          seller_name: string
        }[]
      }
      buyer_visible_archive: {
        Args: { _buyer_company_id?: string; _seller_company_id: string }
        Returns: string
      }
      can_change_product_photo: {
        Args: { _company_id: string }
        Returns: boolean
      }
      can_declare_on_order: { Args: { _order_id: string }; Returns: boolean }
      can_read_company_address: {
        Args: { _company_id: string; _visible: boolean }
        Returns: boolean
      }
      can_see_amounts: { Args: { _company_id: string }; Returns: boolean }
      can_view_seller_catalogue: {
        Args: { _seller_company_id: string }
        Returns: boolean
      }
      can_write_customer_record: {
        Args: { _customer_record_id: string }
        Returns: boolean
      }
      can_write_supplier_record: {
        Args: { _supplier_record_id: string }
        Returns: boolean
      }
      cancel_account_email_change: {
        Args: { _user_id: string }
        Returns: boolean
      }
      cancel_company_sell_request: {
        Args: { _request_id: string }
        Returns: undefined
      }
      cancel_customer_invitation: {
        Args: { _invitation_id: string }
        Returns: undefined
      }
      cancel_direct_purchase: { Args: { _id: string }; Returns: Json }
      change_draft_supplier: {
        Args: {
          _generation_key: string
          _manual_unit_code?: string
          _new_supplier_record_id: string
          _order_id: string
          _purchase_unit_id?: string
        }
        Returns: Json
      }
      choose_hopper_station: { Args: { _station_id: string }; Returns: Json }
      claim_documents_refresh: {
        Args: { _company_ids: string[]; _seller: string }
        Returns: Json
      }
      claim_push_deliveries: {
        Args: { _lease_seconds?: number; _limit?: number }
        Returns: {
          body: string
          delivery_id: string
          event_id: string
          fcm_token: string
          kind: string
          title: string
        }[]
      }
      claim_push_dispatch: {
        Args: { _id: string; _token: string }
        Returns: Json
      }
      close_contab_document_request: {
        Args: { _id: string }
        Returns: undefined
      }
      close_general_inventory: {
        Args: {
          _actor_user_id?: string
          _company_id: string
          _session_id: string
        }
        Returns: Json
      }
      close_order_preparation_notify: {
        Args: {
          _message: string
          _notices: Json
          _order_id: string
          _source_signature: string
          _version: number
        }
        Returns: Json
      }
      close_shopping_list: {
        Args: {
          _company_id: string
          _delivery?: Json
          _direct_notes?: Json
          _general_notes?: string
          _list_id: string
          _supplier_overrides?: Json
        }
        Returns: Json
      }
      commit_shopping_list_item_quantity: {
        Args: {
          _company_id: string
          _direct?: Json
          _expected_assign_at: string
          _expected_assign_count: number
          _expected_quantity: number
          _item_id: string
          _quantity: number
          _quotas?: Json
          _unit_code: string
          _unit_id: string
        }
        Returns: Json
      }
      company_buys: { Args: { _company_id: string }; Returns: boolean }
      company_exists_for_vat: {
        Args: { _vat_number: string }
        Returns: boolean
      }
      company_local_today: { Args: { _company_id: string }; Returns: string }
      company_product_notes_list: {
        Args: { _company_id: string }
        Returns: {
          note: string
          product_id: string
          updated_at: string
          updated_by_name: string
        }[]
      }
      company_scale_status: { Args: { _company_id: string }; Returns: Json }
      company_sells: { Args: { _company_id: string }; Returns: boolean }
      complete_account_email_change: {
        Args: { _request_id: string }
        Returns: string
      }
      complete_push_dispatch: {
        Args: {
          _code: string
          _id: string
          _invalid: boolean
          _ok: boolean
          _retry: boolean
        }
        Returns: undefined
      }
      compute_purchase_need: {
        Args: {
          _available: number
          _min_stock: number
          _needed: number
          _order_multiple?: number
        }
        Returns: {
          raw_need: number
          rounded: boolean
          suggested: number
        }[]
      }
      confirm_account_email_change: {
        Args: { _request_id: string; _token: string }
        Returns: Json
      }
      confirm_all_inventory_drafts: {
        Args: { _session_id: string }
        Returns: Json
      }
      confirm_assignment_coverage: {
        Args: { _assignment_id: string; _confirm?: boolean }
        Returns: Json
      }
      confirm_direct_purchase: { Args: { _id: string }; Returns: Json }
      confirm_goods_receipt: {
        Args: { _actor_user_id?: string; _receipt_id: string }
        Returns: string
      }
      confirm_non_b2b_order_share: {
        Args: {
          _channel: string
          _confirmation_key: string
          _mode?: string
          _order_id: string
          _recipient: string
        }
        Returns: Json
      }
      confirm_shopping_list_product: {
        Args: {
          _archive_id?: string
          _company_id: string
          _list_id?: string
          _product_id: string
          _quantity: number
          _session_id?: string
        }
        Returns: Json
      }
      confirm_supplier_name_change: {
        Args: { _product_id: string }
        Returns: undefined
      }
      copy_b2b_item_to_own_product: {
        Args: {
          _barcode?: string
          _buyer_company_id: string
          _category?: string
          _code?: string
          _description: string
          _force_new?: boolean
          _notes?: string
          _price_unit_id?: string
          _producer_name?: string
          _seller_company_id: string
          _seller_product_id: string
          _stock_unit_id?: string
          _subcategory?: string
        }
        Returns: Json
      }
      correct_auto_confirmed_receipt_item: {
        Args: { _quantity: number; _reason: string; _receipt_item_id: string }
        Returns: Json
      }
      create_collaborator_invitation: {
        Args: {
          _actor_member_id: string
          _email: string
          _first_name: string
          _last_name: string
          _roles: Database["public"]["Enums"]["app_role"][]
        }
        Returns: Json
      }
      create_customer_invitation: {
        Args: {
          _customer_record_id: string
          _email: string
          _price_list_number?: number
          _valid_days?: number
        }
        Returns: {
          invitation_id: string
          invite_code: string
          token: string
        }[]
      }
      create_free_invitation: {
        Args: {
          _email?: string
          _price_list_number?: number
          _seller_company_id: string
          _valid_days?: number
        }
        Returns: {
          invitation_id: string
          invite_code: string
          token: string
        }[]
      }
      create_order_share_link: {
        Args: {
          _actor_user_id?: string
          _expires_at: string
          _keep_existing?: boolean
          _order_id: string
          _recipient_label?: string
          _token_hash: string
        }
        Returns: string
      }
      create_phone_order_from_document: {
        Args: { _document_id: string; _line_matches?: Json }
        Returns: string
      }
      create_product_from_document_line: {
        Args: { _document_id: string; _line_idx: number }
        Returns: string
      }
      create_purchase_orders_from_list: {
        Args: {
          _actor_user_id?: string
          _company_id: string
          _destination_location_id?: string
          _list_id: string
        }
        Returns: Json
      }
      customer_destination_buyer_addresses: {
        Args: { _customer_record_id: string }
        Returns: {
          address_line: string
          city: string
          id: string
          label: string
          postal_code: string
          province: string
          street_number: string
        }[]
      }
      customer_link_access_preview: {
        Args: { _request_id: string; _token: string }
        Returns: Json
      }
      customer_link_inbox: {
        Args: { _seller_company_id?: string }
        Returns: Json
      }
      customer_order_progress: { Args: { _order_ids: string[] }; Returns: Json }
      customer_record_match_suggestions: {
        Args: { _customer_record_id: string }
        Returns: {
          company_id: string
          legal_name: string
          vat_normalized: string
        }[]
      }
      customer_update_order: {
        Args: {
          _address: string
          _delivery_date: string
          _notes: string
          _order_id: string
          _time_from: string
          _time_to: string
        }
        Returns: undefined
      }
      customer_update_order_full: {
        Args: {
          _address: string
          _delivery_date: string
          _items: Json
          _notes: string
          _order_id: string
          _time_from: string
          _time_to: string
        }
        Returns: string
      }
      danea_apply_product_sheet: {
        Args: {
          _archive_id: string
          _company_id: string
          _full: boolean
          _label: string
          _received: number
          _rows: Json
          _unpublish_ids: string[]
          _user_id: string
        }
        Returns: Json
      }
      danea_export_orders_priced: {
        Args: {
          _excluded: Json
          _order_ids: string[]
          _station_id: string
          _warnings: Json
        }
        Returns: Json
      }
      danea_export_stored_prices: {
        Args: { _order_ids: string[]; _station_id: string }
        Returns: Json
      }
      danea_log_order_export: {
        Args: {
          _error: string
          _excluded: Json
          _outcome: string
          _station_id: string
        }
        Returns: string
      }
      danea_log_order_export_warn: {
        Args: {
          _error: string
          _excluded: Json
          _outcome: string
          _station_id: string
          _warnings: Json
        }
        Returns: string
      }
      danea_manual_export_orders: {
        Args: { _excluded: Json; _order_ids: string[]; _warnings: Json }
        Returns: Json
      }
      danea_manual_export_preview: {
        Args: { _order_ids: string[] }
        Returns: Json
      }
      danea_manual_export_set_payload: {
        Args: {
          _export_id: string
          _payload_bytes: number
          _payload_hash: string
        }
        Returns: undefined
      }
      danea_mark_orders_exported: {
        Args: {
          _excluded: Json
          _order_ids: string[]
          _payload_bytes: number
          _payload_hash: string
          _station_id: string
        }
        Returns: string
      }
      danea_orders_delivery_unmatched: {
        Args: { _company_id: string }
        Returns: {
          buyer_name: string
          customer_record_id: string
          number: string
          order_id: string
          place: string
        }[]
      }
      danea_orders_export_candidates:
        | { Args: { _station_id: string }; Returns: Json }
        | {
            Args: { _include_exported: boolean; _station_id: string }
            Returns: Json
          }
      danea_record_price_list_update: {
        Args: { _company_id: string; _run_id: string }
        Returns: undefined
      }
      danea_replace_product_prices: {
        Args: { _company_id: string; _product_ids: string[]; _rows: Json }
        Returns: boolean
      }
      danea_requeue_order: {
        Args: { _order_id: string; _reason: string }
        Returns: undefined
      }
      danea_reserve_order_numbers: {
        Args: { _station_id: string }
        Returns: number
      }
      danea_set_export_deliveries: {
        Args: { _deliveries: Json; _export_id: string; _station_id: string }
        Returns: undefined
      }
      danea_set_export_payload: {
        Args: {
          _export_id: string
          _payload_bytes: number
          _payload_hash: string
          _station_id: string
        }
        Returns: undefined
      }
      ddt_order_line_matches: { Args: { _order_id: string }; Returns: Json }
      deactivate_product_supplier_link_with_lists: {
        Args: { _company_id: string; _link_id: string }
        Returns: Json
      }
      decide_company_relation: {
        Args: { _accept: boolean; _relation_id: string }
        Returns: undefined
      }
      decide_company_sell_request: {
        Args: { _approve: boolean; _reason?: string; _request_id: string }
        Returns: undefined
      }
      decide_customer_link: {
        Args: {
          _accept: boolean
          _as_admin?: boolean
          _item_id: string
          _reason?: string
        }
        Returns: string
      }
      decide_order_change: {
        Args: { _accept: boolean; _note: string; _request_id: string }
        Returns: undefined
      }
      decide_proposed_update: {
        Args: { _accept: boolean; _proposal_id: string }
        Returns: undefined
      }
      delivery_comparison: {
        Args: { _delivery_id: string }
        Returns: {
          accepted_purchase_quantity: number
          accepted_quantity: number
          code: string
          comparison_basis: string
          declared: number
          declared_expiry: string
          declared_producer: string
          declared_producer_lot: string
          declared_purchase_quantity: number
          declared_weight: number
          delivery_item_id: string
          description: string
          difference: number
          dispute_id: string
          dispute_notes: string
          dispute_reason: string
          dispute_status: string
          line_notes: string
          line_type: string
          missing_reason: string
          order_item_id: string
          ordered: number
          ordered_purchase_quantity: number
          outcome: string
          previously_declared: number
          previously_declared_purchase: number
          product_id: string
          purchase_unit_code: string
          status: string
          unit_code: string
        }[]
      }
      disable_company_profile: {
        Args: {
          _actor_user_id: string
          _company_id: string
          _profile: string
          _reason_code: string
          _reason_text: string
        }
        Returns: undefined
      }
      dismiss_auto_close_issue: {
        Args: { _order_id: string }
        Returns: boolean
      }
      dismiss_notifications: { Args: { _ids?: string[] }; Returns: number }
      dispute_purchase_delivery_item: {
        Args: {
          _actor_user_id?: string
          _delivery_item_id: string
          _notes?: string
          _reason: Database["public"]["Enums"]["purchase_dispute_reason"]
        }
        Returns: string
      }
      documents_freshness: { Args: { _company_ids?: string[] }; Returns: Json }
      effective_supplier_conversion: {
        Args: { _link_unit_id: string }
        Returns: {
          conversion_mode: string
          indicative_factor: number
          is_valid: boolean
          package_id: string
          reason: string
          stock_conversion_factor: number
          stock_unit_id: string
        }[]
      }
      ensure_danea_sale_unit: {
        Args: { _actor_user_id?: string; _product_id: string }
        Returns: string
      }
      ensure_default_inventory_location: {
        Args: { _actor_user_id?: string; _company_id: string }
        Returns: string
      }
      ensure_default_product_sale_unit: {
        Args: { _actor_user_id?: string; _product_id: string }
        Returns: string
      }
      ensure_internal_archive: {
        Args: { _actor_user_id?: string; _company_id: string }
        Returns: string
      }
      external_open_delivery: { Args: { _token_hash: string }; Returns: string }
      external_order_snapshot: { Args: { _token_hash: string }; Returns: Json }
      external_set_delivery_item:
        | {
            Args: {
              _declared_expiry?: string
              _declared_producer?: string
              _declared_producer_lot?: string
              _declared_purchase_quantity?: number
              _declared_quantity?: number
              _delivery_item_id: string
              _line_notes?: string
              _missing_reason?: string
              _token_hash: string
            }
            Returns: string
          }
        | {
            Args: {
              _declared_alt_description?: string
              _declared_expiry?: string
              _declared_gross_weight?: number
              _declared_net_weight?: number
              _declared_producer?: string
              _declared_producer_lot?: string
              _declared_purchase_quantity?: number
              _declared_quantity?: number
              _declared_tare_weight?: number
              _declared_unit_price?: number
              _delivery_item_id: string
              _line_notes?: string
              _missing_reason?: string
              _token_hash: string
            }
            Returns: string
          }
      external_submit_delivery: {
        Args: {
          _actor_label?: string
          _delivery_id: string
          _notes?: string
          _token_hash: string
        }
        Returns: string
      }
      finish_customer_link_email: {
        Args: { _request_id: string; _state: string }
        Returns: undefined
      }
      finish_push_delivery: {
        Args: {
          _delivery_id: string
          _error_code?: string
          _ok: boolean
          _token_invalid?: boolean
        }
        Returns: string
      }
      free_hopper_station: { Args: { _station_id: string }; Returns: boolean }
      generate_direct_purchase_draft: {
        Args: {
          _generation_key: string
          _item_ids?: string[]
          _list_id: string
        }
        Returns: Json
      }
      generate_invite_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_supplier_order: {
        Args: {
          _assignment_ids?: string[]
          _delivery?: Json
          _generation_key: string
          _list_id: string
          _supplier_record_id: string
        }
        Returns: Json
      }
      get_collaborator_invitations: {
        Args: { _actor_member_id: string }
        Returns: Json
      }
      get_company_collaboration_history: {
        Args: { _actor_member_id: string; _before_id?: string; _limit?: number }
        Returns: Json
      }
      get_company_collaborators: {
        Args: { _actor_member_id: string }
        Returns: Json
      }
      goods_receipt_history: {
        Args: { _product_id: string }
        Returns: {
          location_name: string
          order_id: string
          order_number: string
          producer_lot_code: string
          producer_name: string
          receipt_id: string
          receipt_number: string
          received_at: string
          status: string
          supplier_name: string
          unit_code: string
          unit_cost: number
          verified_quantity: number
        }[]
      }
      has_active_relation: {
        Args: { _buyer_company_id: string; _seller_company_id: string }
        Returns: boolean
      }
      has_company_feature: {
        Args: { _company_id: string; _feature_key: string }
        Returns: boolean
      }
      has_company_role: {
        Args: {
          _company_id: string
          _role: Database["public"]["Enums"]["app_role"]
        }
        Returns: boolean
      }
      home_day_detail: {
        Args: { _member_id: string; _panel: string }
        Returns: Json
      }
      home_day_summary: { Args: { _member_id: string }; Returns: Json }
      home_period_detail: {
        Args: { _member_id: string; _panel: string; _period: string }
        Returns: Json
      }
      home_secondary: {
        Args: { _member_id: string; _period?: string }
        Returns: Json
      }
      home_visible_blocks: { Args: { _company_id: string }; Returns: string[] }
      home_week_charts: { Args: { _member_id: string }; Returns: Json }
      hopper_command_touch: { Args: { _key_id: string }; Returns: number }
      hopper_key_revoke: {
        Args: { _actor: string; _company_id: string; _station_id?: string }
        Returns: string
      }
      hopper_key_rotate: {
        Args: {
          _actor: string
          _company_id: string
          _hash: string
          _prefix: string
          _salt: string
          _station_id?: string
        }
        Returns: string
      }
      hopper_key_touch: { Args: { _key_id: string }; Returns: number }
      hopper_next_order: {
        Args: { _after?: string; _company_id: string }
        Returns: Json
      }
      hopper_rate_hit: {
        Args: { _bucket: string; _increment?: boolean; _window_minutes: number }
        Returns: number
      }
      hopper_read_key_status: {
        Args: { _company_id: string }
        Returns: {
          created_at: string
          key_prefix: string
          last_used_at: string
          revoked_at: string
          status: string
        }[]
      }
      hopper_station_order: { Args: { _key_id: string }; Returns: Json }
      hopper_station_overview: { Args: { _key_id: string }; Returns: Json }
      hopper_station_signal: {
        Args: { _order_id?: string; _station_id: string }
        Returns: string
      }
      hopper_stations_overview: { Args: { _company_id: string }; Returns: Json }
      hopper_test_command_for_key: { Args: { _key_id: string }; Returns: Json }
      hopper_test_last_commands: {
        Args: { _company_id: string }
        Returns: Json
      }
      hub_contab_apply: {
        Args: { _payload: Json; _seller: string }
        Returns: string
      }
      incassi_find_orders: {
        Args: { _customer_code: string; _order_ref: string; _seller: string }
        Returns: {
          buyer_company_id: string
          order_id: string
        }[]
      }
      incassi_pending_documents: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      initial_stock_unit_options: {
        Args: { _link_id: string; _product_id: string }
        Returns: Json
      }
      initialize_company_owner: {
        Args: { _expected_user_id: string; _member_id: string }
        Returns: undefined
      }
      inventory_card_stock: {
        Args: { _link_id: string; _location_id: string; _product_id: string }
        Returns: {
          counted_at: string
          counted_by: string
          has_count: boolean
          quantity: number
        }[]
      }
      inventory_cards_for: {
        Args: {
          _company_id: string
          _location_id: string
          _manual?: boolean
          _product_id: string
        }
        Returns: {
          label: string
          product_supplier_link_id: string
          rule: string
        }[]
      }
      inventory_count_conversion: {
        Args: { _product_id: string; _unit_id: string }
        Returns: {
          factor: number
          package_id: string
          package_version: number
          stock_unit_id: string
          unit_code: string
          unit_id: string
        }[]
      }
      inventory_count_history: {
        Args: {
          _company_id: string
          _limit?: number
          _location_id?: string
          _product_id: string
        }
        Returns: {
          counted_quantity: number
          created_at: string
          created_by: string
          entry_type: string
          id: string
          location_id: string
          location_name: string
          non_compliant: boolean
          non_compliant_quantity: number
          note: string
          previous_quantity: number
          product_supplier_link_id: string
          session_id: string
          supplier_name: string
          unit_code: string
        }[]
      }
      inventory_location_stock: {
        Args: { _location_id: string; _product_id: string }
        Returns: {
          counted_at: string
          counted_by: string
          has_count: boolean
          quantity: number
        }[]
      }
      inventory_location_stock_list: {
        Args: { _archive_id: string; _company_id: string; _location_id: string }
        Returns: {
          counted_at: string
          has_count: boolean
          product_id: string
          quantity: number
        }[]
      }
      inventory_purchase_cycle_status: {
        Args: { _company_id: string }
        Returns: Json
      }
      inventory_requirements: {
        Args: { _archive_id: string; _company_id: string; _needs?: Json }
        Returns: {
          available: number
          code: string
          count_status: string
          counted_locations: number
          danea_um: string
          description: string
          last_count_at: string
          last_count_quantity: number
          last_count_unit_code: string
          min_stock: number
          needed: number
          order_multiple: number
          product_id: string
          raw_need: number
          rounded: boolean
          suggested: number
          total_locations: number
        }[]
      }
      inventory_session_progress: {
        Args: { _session_id: string }
        Returns: Json
      }
      inventory_session_rows: {
        Args: {
          _category?: string
          _favorites_only?: boolean
          _limit?: number
          _location_id?: string
          _search?: string
          _session_id: string
          _subcategory?: string
        }
        Returns: {
          calculated: number
          card_favorite: boolean
          card_label: string
          category: string
          code: string
          counted: number
          counted_at: string
          counted_by: string
          counted_unit_code: string
          danea_um: string
          description: string
          difference: number
          image_path: string
          is_favorite: boolean
          link_active: boolean
          location_id: string
          location_name: string
          min_stock: number
          non_compliant: boolean
          non_compliant_note: string
          non_compliant_quantity: number
          note: string
          order_multiple: number
          product_id: string
          product_supplier_link_id: string
          proposal_flagged_at: string
          proposal_status: string
          recount_requested_at: string
          stock_unit_code: string
          stock_unit_missing: boolean
          subcategory: string
          supplier_name: string
          supplier_record_id: string
          thumbnail_path: string
          units_comparable: boolean
        }[]
      }
      invitation_preview: {
        Args: { _token: string }
        Returns: {
          company_exists_for_vat: boolean
          customer_address_line: string
          customer_city: string
          customer_delivery_address_line: string
          customer_delivery_city: string
          customer_delivery_notes: string
          customer_delivery_postal_code: string
          customer_delivery_province: string
          customer_email: string
          customer_legal_name: string
          customer_phone: string
          customer_postal_code: string
          customer_province: string
          customer_record_id: string
          customer_tax_code: string
          customer_vat_normalized: string
          customer_vat_number: string
          email: string
          expired: boolean
          invitation_id: string
          seller_company_id: string
          seller_company_name: string
          status: Database["public"]["Enums"]["invitation_status"]
          vat_mismatch: boolean
        }[]
      }
      invite_customer_relation: {
        Args: { _buyer_company_id: string; _seller_company_id: string }
        Returns: string
      }
      is_company_admin: { Args: { _company_id: string }; Returns: boolean }
      is_company_member: { Args: { _company_id: string }; Returns: boolean }
      is_company_owner: { Args: { _company_id: string }; Returns: boolean }
      is_order_supplier: { Args: { _order_id: string }; Returns: boolean }
      is_platform_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      leave_hopper_station: { Args: { _station_id: string }; Returns: boolean }
      link_customer_record_to_relation: {
        Args: { _customer_record_id: string; _relation_id: string }
        Returns: undefined
      }
      link_document_to_existing_order: {
        Args: { _document_id: string; _order_id: string }
        Returns: string
      }
      link_price_series_to_product: {
        Args: {
          _company_id: string
          _product_id: string
          _product_supplier_link_id?: string
          _supplier_company_id: string
          _supplier_product_id: string
        }
        Returns: number
      }
      link_supplier_record_to_relation: {
        Args: { _relation_id: string; _supplier_record_id: string }
        Returns: string
      }
      list_seller_document_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          customer_name: string
          documento: string
          id: string
        }[]
      }
      log_platform_analysis_view: {
        Args: { _section: string }
        Returns: undefined
      }
      manage_card_favorite: {
        Args: { _company_id: string; _favorite: boolean; _link_id: string }
        Returns: boolean
      }
      manage_company_card_order: {
        Args: {
          _member_id: string
          _mode?: string
          _product_ids?: string[]
          _version?: number
        }
        Returns: Json
      }
      manage_company_collaborator: {
        Args: {
          _action: string
          _member_id: string
          _roles?: Database["public"]["Enums"]["app_role"][]
        }
        Returns: Json
      }
      manage_company_delivery_preferences: {
        Args: {
          _address_id: string
          _company_id: string
          _day: string
          _time_from: string
          _window_hours: number
        }
        Returns: undefined
      }
      manage_company_operational_schedule: {
        Args: {
          _company_id: string
          _enabled: boolean
          _friday: boolean
          _monday: boolean
          _reminder_time: string
          _saturday: boolean
          _schedule_type: string
          _sunday: boolean
          _thursday: boolean
          _tuesday: boolean
          _wednesday: boolean
        }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          enabled: boolean
          friday: boolean
          id: string
          monday: boolean
          override_date: string | null
          override_time: string | null
          reminder_time: string | null
          saturday: boolean
          schedule_type: string
          sunday: boolean
          thursday: boolean
          tuesday: boolean
          updated_at: string
          wednesday: boolean
        }
        SetofOptions: {
          from: "*"
          to: "company_operational_schedules"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      manage_company_product_favorite: {
        Args: {
          _actor_user_id?: string
          _company_id: string
          _favorite: boolean
          _product_id: string
        }
        Returns: boolean
      }
      manage_company_scale: {
        Args: {
          _action: string
          _company_id: string
          _is_active?: boolean
          _name?: string
          _scale_id?: string
          _sort_order?: number
        }
        Returns: string
      }
      manage_company_scale_key: {
        Args: {
          _action: string
          _hash?: string
          _prefix?: string
          _salt?: string
          _scale_id: string
        }
        Returns: string
      }
      manage_company_tare: {
        Args: {
          _action: string
          _company_id: string
          _is_active?: boolean
          _name?: string
          _sort_order?: number
          _tare_id?: string
          _weight_kg?: number
        }
        Returns: string
      }
      manage_customer_destination: {
        Args: {
          _action: string
          _address_id?: string
          _buyer_address_id?: string
          _contact_name?: string
          _customer_record_id: string
          _danea_reference?: string
          _destination_id?: string
          _internal_code?: string
          _is_default?: boolean
          _is_head_office?: boolean
          _label?: string
          _notes?: string
          _phone?: string
          _separate_documents?: boolean
          _set_delivery_match?: boolean
        }
        Returns: string
      }
      manage_customer_record: {
        Args: {
          _action: string
          _address_line?: string
          _agent?: string
          _archive_id?: string
          _bank?: string
          _city?: string
          _contact_name?: string
          _country?: string
          _credit_limit?: string
          _customer_record_id?: string
          _danea_extra?: Json
          _delivery_address_line?: string
          _delivery_city?: string
          _delivery_notes?: string
          _delivery_postal_code?: string
          _delivery_province?: string
          _discounts?: string
          _email?: string
          _fax?: string
          _internal_reference?: string
          _legal_name?: string
          _notes?: string
          _our_bank?: string
          _payment_terms?: string
          _pec?: string
          _phone?: string
          _postal_code?: string
          _price_list_number?: number
          _province?: string
          _region?: string
          _sdi_admin_reference?: string
          _sdi_code?: string
          _seller_company_id: string
          _tax_code?: string
          _vat_number?: string
        }
        Returns: string
      }
      manage_customer_record_status: {
        Args: {
          _action: string
          _customer_record_id: string
          _seller_company_id: string
        }
        Returns: string
      }
      manage_hopper: {
        Args: {
          _action: string
          _board_code?: string
          _company_id: string
          _hopper_id?: string
          _is_active?: boolean
          _name?: string
          _product_id?: string
          _station_id?: string
        }
        Returns: string
      }
      manage_hopper_station: {
        Args: {
          _action: string
          _company_id: string
          _is_active?: boolean
          _name?: string
          _station_id?: string
        }
        Returns: string
      }
      manage_internal_product: {
        Args: {
          _action: string
          _actor_user_id?: string
          _barcode?: string
          _category?: string
          _code?: string
          _company_id: string
          _danea_um?: string
          _description?: string
          _notes?: string
          _price_unit_id?: string
          _producer_name?: string
          _product_id?: string
          _subcategory?: string
        }
        Returns: string
      }
      manage_inventory_count_draft: {
        Args: {
          _action: string
          _card_explicit?: boolean
          _link_id?: string
          _location_id?: string
          _product_id?: string
          _quantity?: string
          _session_id: string
          _unit_code?: string
        }
        Returns: number
      }
      manage_inventory_location: {
        Args: {
          _action: string
          _actor_user_id?: string
          _code?: string
          _company_id: string
          _is_default?: boolean
          _location_id?: string
          _name?: string
          _notes?: string
        }
        Returns: string
      }
      manage_inventory_purchase_evaluation: {
        Args: {
          _action: string
          _company_id: string
          _list_id?: string
          _session_id: string
        }
        Returns: undefined
      }
      manage_inventory_session: {
        Args: {
          _action: string
          _actor_user_id?: string
          _archive_id?: string
          _company_id: string
          _location_id?: string
          _name?: string
          _notes?: string
          _scope?: Database["public"]["Enums"]["inventory_session_scope"]
          _session_id?: string
        }
        Returns: string
      }
      manage_order_preparation:
        | {
            Args: {
              _action: string
              _assigned_member_id?: string
              _item_id?: string
              _line_version?: number
              _order_id: string
              _quantity?: number
              _source_signature: string
              _unit_code?: string
              _version: number
              _weight_kg?: number
            }
            Returns: Json
          }
        | {
            Args: {
              _action: string
              _assigned_member_id: string
              _item_id: string
              _line_version: number
              _notify_customer: boolean
              _order_id: string
              _preparer_note: string
              _quantity: number
              _source_signature: string
              _unit_code: string
              _version: number
              _weight_kg: number
            }
            Returns: Json
          }
      manage_platform_team_member: {
        Args: {
          _action: string
          _member_id?: string
          _perm_assistenza?: string
          _perm_aziende?: string
          _perm_impostazioni?: string
          _perm_registro?: string
          _perm_utenti?: string
          _user_id?: string
        }
        Returns: string
      }
      manage_preparation_added_line: {
        Args: {
          _action: string
          _line_id: string
          _line_version: number
          _notify_customer: boolean
          _order_id: string
          _preparer_note: string
          _product_id: string
          _quantity: number
          _source_signature: string
          _unit_code: string
          _weight_kg: number
        }
        Returns: Json
      }
      manage_product_inventory_unit: {
        Args: { _add: boolean; _product_id: string; _unit_id: string }
        Returns: Json
      }
      manage_product_stock_package: {
        Args: {
          _active?: boolean
          _name: string
          _package_id: string
          _product_id: string
          _stock_quantity: number
          _unit_id: string
        }
        Returns: string
      }
      manage_product_stock_settings: {
        Args: {
          _actor_user_id?: string
          _clear_fields?: string[]
          _company_id: string
          _coverage_days?: number
          _min_stock?: number
          _notes?: string
          _order_multiple?: number
          _perishability?: string
          _product_ids: string[]
          _stock_unit_id?: string
        }
        Returns: number
      }
      manage_product_supplier_link: {
        Args: {
          _action: string
          _company_id: string
          _conversion_factor?: number
          _conversion_reference_um?: string
          _is_preferred?: boolean
          _lead_time_days?: number
          _link_id?: string
          _manual_cost?: number
          _min_quantity?: number
          _notes?: string
          _price_unit_id?: string
          _product_id?: string
          _purchase_unit_id?: string
          _sourcing_priority?: number
          _supplier_product_code?: string
          _supplier_record_id?: string
          _supplier_reference_label?: string
        }
        Returns: string
      }
      manage_product_supplier_link_unit: {
        Args: {
          _action: string
          _actor_user_id?: string
          _company_id: string
          _conversion_factor?: number
          _conversion_type?: Database["public"]["Enums"]["sale_conversion_type"]
          _link_id: string
          _unit_id: string
        }
        Returns: string
      }
      manage_purchase_order: {
        Args: {
          _action: string
          _actor_user_id?: string
          _destination_location_id?: string
          _notes?: string
          _order_id: string
          _send_channel?: string
        }
        Returns: string
      }
      manage_purchase_proposal: {
        Args: {
          _action: string
          _actor_user_id?: string
          _company_id: string
          _note?: string
          _product_id: string
          _reason?: string
          _session_id?: string
        }
        Returns: string
      }
      manage_push_preferences: {
        Args: {
          _enabled: boolean
          _member_id: string
          _switched_off_types: string[]
        }
        Returns: Json
      }
      manage_shared_image_category: {
        Args: { _name: string; _parent_id?: string }
        Returns: string
      }
      manage_shared_image_draft: {
        Args: {
          _action: string
          _bytes?: number
          _category?: string
          _checksum?: string
          _file_name?: string
          _id?: string
          _name?: string
          _path?: string
          _sector?: string
          _status?: string
          _subcategory?: string
          _tags?: string
        }
        Returns: string
      }
      manage_shared_product_image: {
        Args: {
          _bytes?: number
          _category: string
          _checksum?: string
          _id: string
          _keywords: string[]
          _name: string
          _path?: string
          _sector?: string
          _subcategory?: string
        }
        Returns: string
      }
      manage_shopping_list: {
        Args: {
          _action: string
          _actor_user_id?: string
          _archive_id?: string
          _company_id: string
          _list_id?: string
          _name?: string
          _notes?: string
        }
        Returns: string
      }
      manage_shopping_list_exclusion: {
        Args: {
          _action: string
          _item_ids: string[]
          _list_id: string
          _reason?: string
        }
        Returns: Json
      }
      manage_supplier_destination: {
        Args: {
          _action: string
          _address_id?: string
          _contact_name?: string
          _danea_reference?: string
          _destination_id?: string
          _function?: Database["public"]["Enums"]["address_function"]
          _internal_code?: string
          _is_default?: boolean
          _label?: string
          _notes?: string
          _phone?: string
          _supplier_record_id: string
        }
        Returns: string
      }
      manage_supplier_record: {
        Args: {
          _action: string
          _address_line?: string
          _agent?: string
          _archive_id?: string
          _bank?: string
          _buyer_company_id: string
          _city?: string
          _contact_name?: string
          _country?: string
          _credit_limit?: string
          _danea_extra?: Json
          _discounts?: string
          _email?: string
          _fax?: string
          _internal_reference?: string
          _legal_name?: string
          _notes?: string
          _our_bank?: string
          _payment_terms?: string
          _pec?: string
          _phone?: string
          _postal_code?: string
          _province?: string
          _region?: string
          _sdi_admin_reference?: string
          _sdi_code?: string
          _supplier_record_id?: string
          _tax_code?: string
          _vat_number?: string
        }
        Returns: string
      }
      manage_supplier_record_status: {
        Args: {
          _action: string
          _buyer_company_id: string
          _supplier_record_id: string
        }
        Returns: string
      }
      manage_unit_of_measure: {
        Args: {
          _action: string
          _actor_user_id?: string
          _code?: string
          _company_id: string
          _description?: string
          _unit_id: string
          _usage?: string
        }
        Returns: string
      }
      manual_danea_cost: {
        Args: { _product_id: string }
        Returns: {
          cost: number
          unit_code: string
          unit_id: string
        }[]
      }
      manual_purchase_indication: {
        Args: { _link_id: string; _quantity: number; _unit_id: string }
        Returns: Json
      }
      mark_notifications_read: { Args: { _ids?: string[] }; Returns: number }
      mark_order_seen_by_supplier: {
        Args: { _order_id: string }
        Returns: undefined
      }
      mark_sell_request_notified: {
        Args: { _request_id: string; _target: string }
        Returns: undefined
      }
      my_account_email_change: { Args: { _user_id: string }; Returns: Json }
      my_contab_customer_codes: {
        Args: Record<PropertyKey, never>
        Returns: {
          code: string
          seller_company_id: string
        }[]
      }
      next_document_number: {
        Args: { _company_id: string; _prefix: string }
        Returns: string
      }
      next_internal_product_code: {
        Args: { _company_id: string }
        Returns: string
      }
      normalize_delivery_weekdays: {
        Args: { _weekdays: number[] }
        Returns: number[]
      }
      normalize_vat: { Args: { _value: string }; Returns: string }
      open_goods_receipt: {
        Args: { _actor_user_id?: string; _delivery_id: string }
        Returns: string
      }
      open_lot_reconciliation: {
        Args: {
          _actor_user_id?: string
          _location_id: string
          _notes?: string
          _product_id: string
        }
        Returns: string
      }
      open_purchase_delivery: {
        Args: {
          _declared_by_name?: string
          _order_id: string
          _origin?: Database["public"]["Enums"]["purchase_delivery_origin"]
        }
        Returns: string
      }
      open_purchase_proposals: {
        Args: { _company_id: string }
        Returns: {
          code: string
          danea_um: string
          description: string
          flag_count: number
          id: string
          last_flagged_at: string
          last_flagged_by: string
          opened_at: string
          opened_by: string
          opened_note: string
          product_id: string
        }[]
      }
      order_added_lines: {
        Args: { _order_ids: string[] }
        Returns: {
          id: string
          order_id: string
          outcome: string
          prepared_quantity: number
          prepared_unit_code: string
          product_name: string
          quantity: number
          state: string
          unit_code: string
        }[]
      }
      order_delivery_progress: {
        Args: { _order_ids: string[] }
        Returns: {
          consegna_at: string
          consegna_stato: string
          in_carico_at: string
          order_id: string
          prepared_at: string
        }[]
      }
      order_item_hoppers: {
        Args: { _order_ids: string[] }
        Returns: {
          active: boolean
          board_code: string
          hopper_name: string
          item_id: string
          manual_reason: string
        }[]
      }
      order_preparation_stage: {
        Args: { _order_ids: string[] }
        Returns: {
          danea_exported: boolean
          has_ddt: boolean
          hopper_eligible: boolean
          order_id: string
          stage: string
          taken_by_member_id: string
        }[]
      }
      order_share_history: { Args: { _order_id: string }; Returns: Json }
      order_supplier_company: { Args: { _order_id: string }; Returns: string }
      owns_customer_record: {
        Args: { _customer_record_id: string }
        Returns: boolean
      }
      owns_supplier_record: {
        Args: { _supplier_record_id: string }
        Returns: boolean
      }
      patch_product_supplier_link: {
        Args: { _link_id: string; _patch: Json }
        Returns: string
      }
      phone_order_document: {
        Args: { _order_ids: string[] }
        Returns: {
          confirmed_at: string
          doc_date: string
          doc_number: string
          lines: Json
          order_id: string
          prepared_at: string
        }[]
      }
      platform_activity_series: {
        Args: { _days: number; _include_test?: boolean }
        Returns: Json
      }
      platform_home_today: { Args: { _include_test?: boolean }; Returns: Json }
      platform_home_todo: { Args: Record<PropertyKey, never>; Returns: Json }
      platform_market_prices: {
        Args: { _days: number; _include_test?: boolean }
        Returns: Json
      }
      platform_market_products: {
        Args: { _days: number; _include_test?: boolean }
        Returns: Json
      }
      platform_market_sellers: {
        Args: { _days: number; _include_test?: boolean }
        Returns: Json
      }
      platform_market_usage: { Args: { _days: number }; Returns: Json }
      platform_market_zones: {
        Args: { _days: number; _include_test?: boolean }
        Returns: Json
      }
      platform_permission: { Args: { _section: string }; Returns: string }
      platform_recent_orders: {
        Args: { _include_test?: boolean; _limit?: number }
        Returns: Json
      }
      platform_sell_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          company_id: string
          company_name: string
          created_at: string
          decided_at: string
          decision_reason: string
          id: string
          origin: string
          requested_by_email: string
          status: string
          vat_number: string
        }[]
      }
      platform_usage_snapshot: {
        Args: {
          _area?: string
          _days: number
          _device?: string
          _page_key?: string
        }
        Returns: Json
      }
      preparation_actor_allowed: {
        Args: { _company_id: string }
        Returns: boolean
      }
      preparation_added_line_complete: {
        Args: {
          _l: Omit<
            Database["public"]["Tables"]["order_preparation_added_lines"]["Row"],
            Database["public"]["Tables"]["order_preparation_added_lines"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      preparation_bundle: { Args: { _member_id: string }; Returns: Json }
      preparation_catalog_search: {
        Args: { _order_id: string; _query: string }
        Returns: Json
      }
      preparation_danea_state: { Args: { _member_id: string }; Returns: Json }
      preparation_field_mode: {
        Args: { _order: string; _sale: string }
        Returns: string
      }
      preparation_line_complete: {
        Args: {
          _item: Omit<
            Database["public"]["Tables"]["purchase_order_items"]["Row"],
            Database["public"]["Tables"]["purchase_order_items"]["ComputedFields"]
          >
          _line: Omit<
            Database["public"]["Tables"]["order_preparation_lines"]["Row"],
            Database["public"]["Tables"]["order_preparation_lines"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      preparation_lot_bundle: { Args: { _member_id: string }; Returns: Json }
      preparation_normalize_unit: { Args: { _unit: string }; Returns: string }
      preparation_order_actions_bundle: {
        Args: { _member_id: string }
        Returns: Json
      }
      preparation_order_destinations: {
        Args: { _order_id: string }
        Returns: Json
      }
      preparation_order_signature: {
        Args: { _order_id: string }
        Returns: string
      }
      preparation_scale_reading: { Args: { _scale_id: string }; Returns: Json }
      preparation_scale_readings: {
        Args: { _member_id: string }
        Returns: Json
      }
      preparation_weighing_bundle: {
        Args: { _member_id: string }
        Returns: Json
      }
      preparation_weight_only_kg: {
        Args: { _order: string; _sale: string }
        Returns: boolean
      }
      preview_collaborator_invitation: {
        Args: { _token: string }
        Returns: Json
      }
      price_series_key: {
        Args: {
          _company_id: string
          _supplier_company_id: string
          _supplier_label: string
          _supplier_product_id: string
          _supplier_record_id: string
          _supplier_reference: string
        }
        Returns: string
      }
      product_count_units: {
        Args: { _company_id: string; _product_ids: string[] }
        Returns: {
          conversion_factor: number
          conversion_reference_um: string
          is_base: boolean
          product_id: string
          sources: string[]
          unit_code: string
          unit_label: string
        }[]
      }
      product_lot_availability: {
        Args: { _product_id: string }
        Returns: {
          entered_at: string
          expiry_date: string
          initial_quantity: number
          internal_code: string
          location_id: string
          location_name: string
          lot_id: string
          producer_lot_code: string
          producer_name: string
          remaining_quantity: number
          status: string
          supplier_name: string
          supplier_record_id: string
          unit_code: string
          unit_cost: number
        }[]
      }
      product_lot_reconciliation: {
        Args: { _location_id?: string; _product_id: string }
        Returns: {
          difference: number
          has_count: boolean
          location_id: string
          location_name: string
          lots_theoretical: number
          physical: number
        }[]
      }
      product_purchase_units_overview: {
        Args: { _company_id: string }
        Returns: {
          is_b2b: boolean
          is_preferred: boolean
          link_id: string
          product_id: string
          purchasable: boolean
          supplier_name: string
          supplier_record_id: string
          units: Json
        }[]
      }
      product_stock_overview: { Args: { _product_id: string }; Returns: Json }
      product_supplier_b2b_options: {
        Args: { _company_id: string; _product_id: string }
        Returns: {
          is_b2b: boolean
          link_id: string
          price_unit_code: string
          purchasable: boolean
          seller_company_id: string
          source_product_id: string
          supplier_record_id: string
        }[]
      }
      product_supplier_overview: {
        Args: { _product_id: string }
        Returns: {
          b2b_relation_status: Database["public"]["Enums"]["relation_status"]
          conversion_factor: number
          conversion_reference_um: string
          danea_cost_at: string
          danea_gross_cost: number
          danea_net_cost: number
          is_active: boolean
          is_preferred: boolean
          lead_time_days: number
          link_id: string
          manual_cost: number
          manual_cost_at: string
          min_quantity: number
          notes: string
          origin: Database["public"]["Enums"]["product_supplier_origin"]
          purchase_unit_code: string
          purchase_unit_id: string
          purchase_units: Json
          sourcing_priority: number
          supplier_internal_reference: string
          supplier_name: string
          supplier_product_code: string
          supplier_record_id: string
          supplier_reference_label: string
        }[]
      }
      product_unit_config_issues: {
        Args: { _company_id: string; _product_ids?: string[] }
        Returns: {
          product_id: string
          reason: string
          reason_code: string
        }[]
      }
      propagate_seller_price_change: {
        Args: {
          _event_key?: string
          _product_ids: string[]
          _seller_company_id: string
        }
        Returns: number
      }
      propose_preparation_line_lot: {
        Args: { _added: boolean; _line_id: string; _order_id: string }
        Returns: Json
      }
      purchase_order_overview: {
        Args: { _company_id: string }
        Returns: {
          archive_id: string
          created_at: string
          declared_total: number
          deliveries: number
          delivery_address_id: string
          delivery_address_text: string
          delivery_date: string
          delivery_time_from: string
          delivery_time_to: string
          destination_location_id: string
          destination_name: string
          lines: number
          lines_without_equivalent: number
          notes: string
          number: string
          open_disputes: number
          order_id: string
          ordered_total: number
          received_total: number
          send_status: string
          sent_at: string
          shopping_list_number: string
          status: string
          supplier_name: string
          supplier_notes: string
          supplier_record_id: string
        }[]
      }
      purchase_proposal_history: {
        Args: { _company_id: string; _limit?: number; _product_id: string }
        Returns: {
          created_at: string
          created_by: string
          event_type: string
          id: string
          note: string
          proposal_id: string
          proposal_status: string
          reference_id: string
        }[]
      }
      purge_platform_usage_events: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      push_allowed_types: { Args: { _member_id: string }; Returns: string[] }
      push_settings: { Args: { _member_id: string }; Returns: Json }
      receive_purchase_order: {
        Args: {
          _delivery_id?: string
          _delivery_version?: string
          _lines: Json
          _notes?: string
          _order_id: string
          _order_version: string
          _request_key: string
        }
        Returns: Json
      }
      record_b2b_price_for_buyer: {
        Args: {
          _buyer_company_id: string
          _event_key?: string
          _notes?: string
          _observed_at?: string
          _seller_company_id: string
          _seller_product_id: string
          _source?: Database["public"]["Enums"]["price_observation_source"]
        }
        Returns: string
      }
      record_collaborator_invitation_send: {
        Args: {
          _error_code?: string
          _outcome: string
          _send_id: string
          _send_token: string
        }
        Returns: undefined
      }
      record_documents_refresh: {
        Args: { _company_ids: string[]; _new_count: number; _outcome: string }
        Returns: undefined
      }
      record_inventory_adjustment: {
        Args: {
          _actor_user_id?: string
          _card_explicit?: boolean
          _company_id: string
          _link_id?: string
          _location_id: string
          _notes?: string
          _product_id: string
          _quantity: number
          _reason: string
          _reference_count_id?: string
        }
        Returns: string
      }
      record_inventory_count: {
        Args: {
          _actor_user_id?: string
          _card_explicit?: boolean
          _company_id: string
          _counted_quantity: number
          _link_id?: string
          _location_id: string
          _notes?: string
          _product_id: string
          _session_id: string
          _unit_code?: string
          _unit_id?: string
        }
        Returns: string
      }
      record_inventory_count_entry: {
        Args: {
          _actor_user_id?: string
          _card_explicit?: boolean
          _company_id: string
          _counted_quantity?: number
          _entry_type?: string
          _link_id?: string
          _location_id: string
          _non_compliant?: boolean
          _non_compliant_quantity?: number
          _notes?: string
          _product_id: string
          _session_id: string
          _unit_code?: string
          _unit_id?: string
        }
        Returns: string
      }
      record_platform_usage_event: {
        Args: {
          _device: string
          _element_key: string
          _event_type: string
          _metric_value?: number
          _page_key: string
          _visit_id: string
        }
        Returns: undefined
      }
      record_price_observation: {
        Args: {
          _company_id: string
          _conversion_factor?: number
          _conversion_reference_um?: string
          _currency?: string
          _gross_price?: number
          _kind?: Database["public"]["Enums"]["price_observation_kind"]
          _net_price?: number
          _notes?: string
          _observed_at?: string
          _price_basis?: Database["public"]["Enums"]["price_basis"]
          _price_list_id?: string
          _price_list_number?: number
          _price_unit_code?: string
          _product_id?: string
          _product_supplier_link_id?: string
          _source: Database["public"]["Enums"]["price_observation_source"]
          _source_event_key?: string
          _source_ref_id?: string
          _source_ref_table?: string
          _supplier_company_id?: string
          _supplier_label?: string
          _supplier_product_id?: string
          _supplier_record_id?: string
          _supplier_reference?: string
        }
        Returns: string
      }
      register_company: {
        Args: {
          _address_line?: string
          _can_buy: boolean
          _can_sell: boolean
          _city?: string
          _delivery_address_line?: string
          _delivery_city?: string
          _delivery_notes?: string
          _delivery_postal_code?: string
          _delivery_province?: string
          _email?: string
          _legal_name: string
          _phone?: string
          _postal_code?: string
          _province?: string
          _tax_code?: string
          _vat_number?: string
        }
        Returns: string
      }
      register_direct_purchase: {
        Args: { _item_id: string; _notes?: string }
        Returns: Json
      }
      register_push_device: {
        Args: {
          _device_id: string
          _label: string
          _member_id: string
          _platform: string
          _token?: string
        }
        Returns: string
      }
      reject_account_email_change: {
        Args: { _request_id: string; _token: string }
        Returns: Json
      }
      relation_is_operational: {
        Args: { _buyer_company_id: string; _seller_company_id: string }
        Returns: boolean
      }
      release_account_email_change: {
        Args: { _request_id: string; _undeliverable?: boolean }
        Returns: undefined
      }
      release_order_preparation: { Args: { _order_id: string }; Returns: Json }
      remove_product_image: {
        Args: {
          _actor_user_id: string
          _company_id: string
          _product_id: string
        }
        Returns: {
          old_image_path: string
          old_thumbnail_path: string
        }[]
      }
      remove_seller_favorites: {
        Args: {
          _buyer_company_id: string
          _expected_count: number
          _seller_company_id: string
        }
        Returns: Json
      }
      remove_shopping_list_item: {
        Args: { _actor_user_id?: string; _company_id: string; _item_id: string }
        Returns: boolean
      }
      reopen_inventory_count: {
        Args: { _company_id: string; _reset?: boolean; _session_id: string }
        Returns: Json
      }
      request_account_email_change: {
        Args: { _new_email: string; _user_id: string }
        Returns: Json
      }
      request_company_sell: { Args: { _company_id: string }; Returns: string }
      request_contab_document: {
        Args: { _documento_id: string }
        Returns: Json
      }
      request_customer_link: {
        Args: { _color: string; _owner_email: string; _record_ids: string[] }
        Returns: string
      }
      request_order_change: {
        Args: { _note: string; _order_id: string }
        Returns: string
      }
      request_push_test: {
        Args: { _device: string; _member_id: string }
        Returns: Json
      }
      request_supplier_relation: {
        Args: { _buyer_company_id: string; _seller_company_id: string }
        Returns: string
      }
      resend_collaborator_invitation: {
        Args: { _actor_member_id: string; _invitation_id: string }
        Returns: Json
      }
      resend_customer_invitation: {
        Args: { _invitation_id: string; _valid_days?: number }
        Returns: {
          invitation_id: string
          token: string
        }[]
      }
      reserve_customer_link_email: {
        Args: { _request_id: string }
        Returns: Json
      }
      reset_open_inventory_count: {
        Args: { _session_id: string }
        Returns: Json
      }
      resolve_danea_supplier_match: {
        Args: {
          _action: string
          _company_id: string
          _legal_name?: string
          _match_id: string
          _supplier_record_id?: string
        }
        Returns: string
      }
      resolve_default_price_list: {
        Args: { _company_id: string }
        Returns: number
      }
      resolve_lot_reconciliation: {
        Args: {
          _action: string
          _actor_user_id?: string
          _notes?: string
          _quantity?: number
          _reconciliation_id: string
          _stock_lot_id?: string
        }
        Returns: string
      }
      resolve_order_share_token: {
        Args: { _token_hash: string }
        Returns: string
      }
      resolve_purchase_delivery_dispute: {
        Args: {
          _accepted_quantity?: number
          _actor_user_id?: string
          _dispute_id: string
          _notes?: string
          _resolution: string
        }
        Returns: string
      }
      resolve_relation_records: {
        Args: { _relation_id: string }
        Returns: undefined
      }
      restore_shared_product_image_version: {
        Args: { _id: string }
        Returns: string
      }
      revoke_collaborator_invitation: {
        Args: { _actor_member_id: string; _invitation_id: string }
        Returns: Json
      }
      revoke_company_relation: {
        Args: { _relation_id: string }
        Returns: undefined
      }
      revoke_order_share_link: {
        Args: { _actor_user_id?: string; _link_id: string }
        Returns: string
      }
      revoke_push_device: {
        Args: { _device: string; _member_id: string }
        Returns: boolean
      }
      save_home_preferences: {
        Args: { _layout: Json; _member_id: string }
        Returns: Json
      }
      save_preparation_line_lots: {
        Args: {
          _added: boolean
          _line_id: string
          _lots: Json
          _order_id: string
        }
        Returns: Json
      }
      save_preparation_line_weighed: {
        Args: {
          _action: string
          _added: boolean
          _containers?: number
          _gross_kg?: number
          _item_id: string
          _line_version: number
          _notify_customer: boolean
          _order_id: string
          _preparer_note: string
          _quantity: number
          _source_edited?: boolean
          _source_id?: string
          _source_kind?: string
          _source_signature: string
          _tare_id?: string
          _tare_kg?: number
          _unit_code: string
          _version: number
          _weight_kg: number
        }
        Returns: Json
      }
      save_preparation_tare: {
        Args: { _name: string; _order_id: string; _weight_kg: number }
        Returns: string
      }
      save_product_purchase_units:
        | {
            Args: {
              _default_unit_id: string
              _product_id: string
              _unit_ids: string[]
            }
            Returns: undefined
          }
        | {
            Args: {
              _actor_user_id: string
              _default_unit_id: string
              _product_id: string
              _unit_ids: string[]
            }
            Returns: undefined
          }
      save_shopping_item_note: {
        Args: {
          _company_id: string
          _item_id: string
          _notes: string
          _remember?: boolean
        }
        Returns: undefined
      }
      save_shopping_list_delivery_place:
        | {
            Args: {
              _list_id: string
              _supplier_record_id: string
              _text: string
            }
            Returns: {
              company_id: string
              created_at: string
              created_by: string
              id: string
              supplier_record_id: string | null
              text: string
            }
            SetofOptions: {
              from: "*"
              to: "company_delivery_places"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: { _list_id: string; _text: string }
            Returns: {
              company_id: string
              created_at: string
              created_by: string
              id: string
              supplier_record_id: string | null
              text: string
            }
            SetofOptions: {
              from: "*"
              to: "company_delivery_places"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      scale_key_touch: { Args: { _key_id: string }; Returns: number }
      scale_reading_put: {
        Args: {
          _key_id: string
          _kind: string
          _stable: boolean
          _status: string
          _weight_kg: number
        }
        Returns: string
      }
      search_companies: {
        Args: { _query: string; _role: string }
        Returns: {
          city: string
          id: string
          legal_name: string
          province: string
        }[]
      }
      seed_price_series_for_favorite: {
        Args: {
          _buyer_company_id: string
          _seller_company_id: string
          _seller_product_id: string
        }
        Returns: string
      }
      select_product_library_image: {
        Args: { _image_id: string; _prefer?: boolean; _product_id: string }
        Returns: undefined
      }
      seller_auto_close_issues: {
        Args: Record<PropertyKey, never>
        Returns: {
          customer: string
          danea_number: number
          delivery_date: string
          first_detected_at: string
          last_checked_at: string
          order_id: string
          order_number: string
          reason: string
        }[]
      }
      seller_price_info_for: {
        Args: { _seller_company_id: string }
        Returns: {
          info_text: string
          last_price_update_at: string
          usual_update_time: string
        }[]
      }
      send_hopper_test_command: {
        Args: { _hopper_id: string; _quantita: number; _unita?: string }
        Returns: Json
      }
      set_company_capabilities: {
        Args: { _can_buy: boolean; _can_sell: boolean; _company_id: string }
        Returns: undefined
      }
      set_customer_link_group_color: {
        Args: { _color: string; _group_id: string }
        Returns: undefined
      }
      set_customer_price_list: {
        Args: { _customer_record_id: string; _list_number: number }
        Returns: undefined
      }
      set_default_price_list: {
        Args: { _company_id: string; _list_number: number }
        Returns: undefined
      }
      set_delivery_document_ignored: {
        Args: { _document_id: string; _ignored: boolean }
        Returns: boolean
      }
      set_goods_receipt_item: {
        Args: {
          _actor_user_id?: string
          _clear_price_quantity?: boolean
          _clear_price_unit?: boolean
          _expiry_date?: string
          _notes?: string
          _price_quantity?: number
          _price_unit_code?: string
          _price_unit_id?: string
          _producer_lot_code?: string
          _producer_name?: string
          _receipt_item_id: string
          _unit_cost?: number
          _verified_quantity?: number
        }
        Returns: string
      }
      set_hopper_button: {
        Args: { _hopper_id: string; _short_name: string; _sort_order: number }
        Returns: string
      }
      set_initial_stock_unit: {
        Args: { _product_id: string; _unit_id: string }
        Returns: Json
      }
      set_inventory_purchase_evaluation: {
        Args: {
          _product_id: string
          _quantity?: number
          _session_id: string
          _status: string
        }
        Returns: {
          company_id: string
          created_at: string
          decided_quantity: number | null
          id: string
          product_id: string
          session_id: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "inventory_purchase_evaluation_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_preferred_product_supplier: {
        Args: {
          _company_id: string
          _product_id: string
          _supplier_record_id?: string
        }
        Returns: undefined
      }
      set_product_b2b_visibility: {
        Args: {
          _actor_user_id?: string
          _company_id: string
          _product_ids: string[]
          _visible: boolean
        }
        Returns: number
      }
      set_product_commercial_availability: {
        Args: {
          _availability: Database["public"]["Enums"]["product_commercial_availability"]
          _company_id: string
          _product_id: string
        }
        Returns: undefined
      }
      set_product_customer_note: {
        Args: { _company_id: string; _note: string; _product_id: string }
        Returns: undefined
      }
      set_product_habitual_locations: {
        Args: {
          _location_ids: string[]
          _primary_location_id: string
          _product_id: string
        }
        Returns: undefined
      }
      set_product_image: {
        Args: {
          _actor_user_id: string
          _archive_id: string
          _byte_size: number
          _checksum_sha256: string
          _company_id: string
          _content_type: string
          _height: number
          _image_path: string
          _product_id: string
          _thumbnail_byte_size: number
          _thumbnail_height: number
          _thumbnail_path: string
          _thumbnail_width: number
          _width: number
        }
        Returns: {
          old_image_path: string
          old_thumbnail_path: string
        }[]
      }
      set_product_preparation_tare: {
        Args: { _company_id: string; _product_id: string; _tare_id: string }
        Returns: boolean
      }
      set_product_price_unit: {
        Args: {
          _company_id: string
          _price_unit_id?: string
          _product_id: string
        }
        Returns: undefined
      }
      set_product_stock_unit: {
        Args: { _product_id: string; _unit_id: string }
        Returns: Json
      }
      set_product_supplier_delivery_schedule: {
        Args: {
          _inherit?: boolean
          _link_id: string
          _month_day?: number
          _weekdays?: number[]
        }
        Returns: string
      }
      set_purchase_delivery_item: {
        Args: {
          _actor_label?: string
          _declared_expiry?: string
          _declared_producer?: string
          _declared_producer_lot?: string
          _declared_purchase_quantity?: number
          _declared_quantity?: number
          _declared_weight?: number
          _delivery_item_id: string
          _line_notes?: string
          _missing_reason?: string
        }
        Returns: string
      }
      set_purchase_order_delivery: {
        Args: {
          _address_id: string
          _address_text: string
          _date: string
          _order_id: string
          _supplier_notes: string
          _time_from: string
          _time_to: string
        }
        Returns: string
      }
      set_relation_side_enabled: {
        Args: { _enabled: boolean; _relation_id: string }
        Returns: undefined
      }
      set_seller_price_info: {
        Args: {
          _company_id: string
          _info_text: string
          _usual_update_time: string
        }
        Returns: {
          company_id: string
          created_at: string
          info_text: string | null
          last_price_update_at: string | null
          last_price_update_run_id: string | null
          last_price_update_source: string | null
          updated_at: string
          updated_by: string | null
          usual_update_time: string | null
        }
        SetofOptions: {
          from: "*"
          to: "seller_price_info"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_shopping_cart_added_order: { Args: { _items: Json }; Returns: number }
      set_shopping_list_delivery_date: {
        Args: { _company_id: string; _delivery_date: string; _list_id: string }
        Returns: string
      }
      set_shopping_list_direct_quota: {
        Args: {
          _company_id: string
          _item_id: string
          _quantity: number
          _unit_code?: string
          _unit_id?: string
        }
        Returns: Json
      }
      set_shopping_list_item_notes: {
        Args: { _company_id: string; _item_id: string; _notes: string }
        Returns: undefined
      }
      set_shopping_list_item_quantity: {
        Args: {
          _actor_user_id?: string
          _company_id: string
          _decided_quantity: number
          _decided_unit_code?: string
          _decided_unit_id?: string
          _item_id: string
          _notes?: string
          _reason?: string
        }
        Returns: string
      }
      set_shopping_list_item_quantity_lock: {
        Args: { _item_id: string; _locked: boolean }
        Returns: string
      }
      set_shopping_list_schedule_override: {
        Args: { _company_id: string; _time: string }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          enabled: boolean
          friday: boolean
          id: string
          monday: boolean
          override_date: string | null
          override_time: string | null
          reminder_time: string | null
          saturday: boolean
          schedule_type: string
          sunday: boolean
          thursday: boolean
          tuesday: boolean
          updated_at: string
          wednesday: boolean
        }
        SetofOptions: {
          from: "*"
          to: "company_operational_schedules"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_shopping_list_supplier_selection: {
        Args: { _item_id: string; _link_id: string; _selected: boolean }
        Returns: Json
      }
      set_supplier_delivery_schedule: {
        Args: {
          _month_day?: number
          _supplier_record_id: string
          _weekdays?: number[]
        }
        Returns: string
      }
      set_supplier_notice: {
        Args: { _days: number; _supplier_record_id: string }
        Returns: undefined
      }
      set_supplier_unit_conversion: {
        Args: {
          _factor?: number
          _indicative?: number
          _link_unit_id: string
          _mode: string
          _package_id?: string
        }
        Returns: undefined
      }
      shares_company_with: { Args: { _user_id: string }; Returns: boolean }
      shares_relation_with: { Args: { _company_id: string }; Returns: boolean }
      shopping_current_list: { Args: { _company_id: string }; Returns: Json }
      shopping_item_stock_unit_id: {
        Args: { _item_id: string }
        Returns: string
      }
      shopping_item_supplier_units: {
        Args: { _item_id: string }
        Returns: {
          allow_manual: boolean
          is_b2b: boolean
          link_id: string
          price_unit_code: string
          purchasable: boolean
          seller_company_id: string
          source_linked: boolean
          source_product_id: string
          units: Json
        }[]
      }
      shopping_link_b2b_source: {
        Args: { _company_id: string; _link_id: string }
        Returns: {
          is_b2b: boolean
          purchasable: boolean
          seller_company_id: string
          source_product_id: string
        }[]
      }
      shopping_list_cards_bundle: {
        Args: { _company_id: string; _item_ids: string[] }
        Returns: {
          b2b_options: Json
          item_id: string
          overview: Json
          product_id: string
          supplier_units: Json
        }[]
      }
      shopping_list_close_preview: { Args: { _list_id: string }; Returns: Json }
      shopping_list_generation_preview: {
        Args: { _list_id: string }
        Returns: Json
      }
      shopping_list_item_state: {
        Args: { _item_id: string }
        Returns: {
          assigned: number
          remaining: number
          status: string
          under_minimum: number
          untranslatable: number
        }[]
      }
      shopping_list_order_facts: {
        Args: { _list_id: string }
        Returns: {
          item_id: string
          order_state: string
        }[]
      }
      shopping_list_overview: {
        Args: { _list_id: string }
        Returns: {
          assigned: number
          change_reason: string
          code: string
          created_at: string
          current_available: number
          current_min_stock: number
          current_order_multiple: number
          current_suggested: number
          decided_quantity: number
          description: string
          item_id: string
          origin: string
          product_id: string
          remaining: number
          snapshot_available: number
          snapshot_min_stock: number
          snapshot_needed: number
          snapshot_order_multiple: number
          snapshot_raw_need: number
          status: string
          suggested_quantity: number
          suppliers_available: number
          under_minimum: number
          unit_code: string
          untranslatable: number
        }[]
      }
      start_full_general_inventory: {
        Args: { _archive_id?: string; _company_id: string; _name?: string }
        Returns: string
      }
      start_general_inventory: {
        Args: {
          _actor_user_id?: string
          _archive_id?: string
          _company_id: string
          _name?: string
        }
        Returns: string
      }
      submit_purchase_delivery: {
        Args: { _actor_label?: string; _delivery_id: string; _notes?: string }
        Returns: string
      }
      supplier_cancel_order: {
        Args: { _order_id: string; _reason: string }
        Returns: string
      }
      supplier_product_notes: {
        Args: { _company_id: string }
        Returns: {
          note: string
          product_id: string
          supplier_name: string
        }[]
      }
      supplier_record_match_suggestions: {
        Args: { _relation_id: string }
        Returns: {
          city: string
          id: string
          internal_reference: string
          legal_name: string
          vat_number: string
        }[]
      }
      supplier_update_order_delivery: {
        Args: {
          _address?: Json
          _date: string
          _order_id: string
          _time_from: string
          _time_to: string
        }
        Returns: Json
      }
      sync_danea_product_supplier_links: {
        Args: { _company_id: string }
        Returns: Json
      }
      take_order_preparation: { Args: { _order_id: string }; Returns: Json }
      toggle_product_destination_star: {
        Args: {
          _company_id: string
          _direct?: boolean
          _link_id?: string
          _on?: boolean
          _product_id: string
        }
        Returns: undefined
      }
      tom_log_command: {
        Args: {
          _card_key: string
          _command: Json
          _outcome: string
          _tom_session_id: string
          _transcript: string
          _user_id: string
        }
        Returns: undefined
      }
      tom_reserve_phrase: {
        Args: {
          _max_phrases: number
          _tom_session_id: string
          _user_id: string
        }
        Returns: string
      }
      tom_start_session: {
        Args: {
          _company_id: string
          _inventory_session_id: string
          _max_daily: number
          _page: string
          _user_id: string
        }
        Returns: string
      }
      undo_non_b2b_order_send_confirmation: {
        Args: { _confirmation_key: string; _order_id: string; _reason: string }
        Returns: Json
      }
      unlink_b2b_catalog_item: {
        Args: { _company_id: string; _link_id: string }
        Returns: Json
      }
      unlink_customer_link: { Args: { _record_ids: string[] }; Returns: number }
      unlink_customer_records: {
        Args: { _record_ids: string[] }
        Returns: number
      }
      unlink_product_supplier: {
        Args: { _company_id: string; _item_id?: string; _link_id: string }
        Returns: string
      }
      unlink_supplier_preview: {
        Args: { _company_id: string; _link_id: string }
        Returns: Json
      }
      update_direct_purchase_draft: {
        Args: { _header: Json; _id: string; _lines?: Json }
        Returns: Json
      }
      update_draft_order: {
        Args: { _delivery?: Json; _lines?: Json; _order_id: string }
        Returns: Json
      }
      wake_push_delivery: { Args: { _id: string }; Returns: undefined }
    }
    Enums: {
      address_function:
        | "sede_legale"
        | "sede_operativa"
        | "consegna"
        | "ritiro"
        | "magazzino"
      app_role: "amministratore" | "operatore" | "trasportatore" | "piattaforma"
      danea_connection_status: "attivo" | "revocato"
      danea_supplier_match_status: "da_associare" | "associato" | "ignorato"
      danea_sync_mode: "full" | "incremental"
      danea_sync_outcome: "in_corso" | "completato" | "fallito"
      danea_sync_source: "postazione" | "manuale"
      delivery_line_event_type:
        | "dichiarata"
        | "modificata"
        | "contestata"
        | "rettificata"
        | "accettata"
        | "rifiutata"
      direct_purchase_status: "bozza" | "confermato" | "annullato"
      entity_status: "attivo" | "disattivato" | "revocato"
      goods_receipt_status: "bozza" | "confermato"
      inventory_movement_type:
        | "entrata_acquisto"
        | "uscita_cliente"
        | "scarto"
        | "reso"
        | "trasferimento"
        | "rettifica"
        | "reso_cliente"
        | "reso_fornitore"
        | "adeguamento_inventario"
      inventory_session_scope: "generale" | "ubicazione"
      inventory_session_status: "in_corso" | "completata" | "annullata"
      invitation_status:
        | "in_attesa"
        | "accettato"
        | "annullato"
        | "annullato_scaduto"
      lot_reconciliation_status: "aperta" | "riconciliata" | "ignorata"
      price_basis: "netto" | "lordo"
      price_observation_kind: "observed_price" | "actual_purchase_cost"
      price_observation_source:
        | "danea_supplier_cost"
        | "danea_price_list"
        | "b2b_price_list"
        | "manual_cost"
        | "supplier_confirmation"
        | "goods_receipt"
        | "backfill_initial"
      product_commercial_availability:
        | "available"
        | "on_order"
        | "temporarily_unavailable"
      product_origin: "danea" | "interno"
      product_publish_status: "pubblicato" | "non_pubblicato"
      product_supplier_origin: "manuale" | "danea"
      proposed_update_status: "in_attesa" | "accettato" | "rifiutato"
      purchase_delivery_line_status:
        | "dichiarata"
        | "accettata"
        | "contestata"
        | "rettificata"
        | "rifiutata"
      purchase_delivery_line_type:
        | "ordinata"
        | "aggiunta_fornitore"
        | "sostituzione"
      purchase_delivery_origin:
        | "fornitore_b2b"
        | "fornitore_link_esterno"
        | "operatore_interno"
      purchase_delivery_status:
        | "bozza"
        | "dichiarata"
        | "in_contestazione"
        | "accettata"
        | "chiusa_con_rifiuti"
      purchase_dispute_reason:
        | "quantita_inferiore"
        | "quantita_superiore"
        | "non_consegnato"
        | "non_ordinato"
        | "qualita"
        | "pezzatura"
        | "altro"
      purchase_dispute_status:
        | "aperta"
        | "risolta_accettata"
        | "risolta_rettificata"
        | "risolta_rifiutata"
      purchase_order_status:
        | "bozza"
        | "inviato"
        | "parzialmente_consegnato"
        | "consegnato"
        | "chiuso"
        | "annullato"
      relation_origin: "invito_fornitore" | "richiesta_cliente"
      relation_status:
        | "in_attesa"
        | "attivo"
        | "sospeso"
        | "revocato"
        | "rifiutato"
      sale_conversion_type: "esatta" | "indicativa"
      shopping_list_item_origin: "manuale" | "fabbisogno" | "inventario"
      shopping_list_status: "aperta" | "confermata" | "chiusa" | "annullata"
      stock_lot_status: "disponibile" | "esaurito" | "bloccato"
      unit_usage: "acquisto" | "vendita" | "entrambi"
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
      address_function: [
        "sede_legale",
        "sede_operativa",
        "consegna",
        "ritiro",
        "magazzino",
      ],
      app_role: ["amministratore", "operatore", "trasportatore", "piattaforma"],
      danea_connection_status: ["attivo", "revocato"],
      danea_supplier_match_status: ["da_associare", "associato", "ignorato"],
      danea_sync_mode: ["full", "incremental"],
      danea_sync_outcome: ["in_corso", "completato", "fallito"],
      danea_sync_source: ["postazione", "manuale"],
      delivery_line_event_type: [
        "dichiarata",
        "modificata",
        "contestata",
        "rettificata",
        "accettata",
        "rifiutata",
      ],
      direct_purchase_status: ["bozza", "confermato", "annullato"],
      entity_status: ["attivo", "disattivato", "revocato"],
      goods_receipt_status: ["bozza", "confermato"],
      inventory_movement_type: [
        "entrata_acquisto",
        "uscita_cliente",
        "scarto",
        "reso",
        "trasferimento",
        "rettifica",
        "reso_cliente",
        "reso_fornitore",
        "adeguamento_inventario",
      ],
      inventory_session_scope: ["generale", "ubicazione"],
      inventory_session_status: ["in_corso", "completata", "annullata"],
      invitation_status: [
        "in_attesa",
        "accettato",
        "annullato",
        "annullato_scaduto",
      ],
      lot_reconciliation_status: ["aperta", "riconciliata", "ignorata"],
      price_basis: ["netto", "lordo"],
      price_observation_kind: ["observed_price", "actual_purchase_cost"],
      price_observation_source: [
        "danea_supplier_cost",
        "danea_price_list",
        "b2b_price_list",
        "manual_cost",
        "supplier_confirmation",
        "goods_receipt",
        "backfill_initial",
      ],
      product_commercial_availability: [
        "available",
        "on_order",
        "temporarily_unavailable",
      ],
      product_origin: ["danea", "interno"],
      product_publish_status: ["pubblicato", "non_pubblicato"],
      product_supplier_origin: ["manuale", "danea"],
      proposed_update_status: ["in_attesa", "accettato", "rifiutato"],
      purchase_delivery_line_status: [
        "dichiarata",
        "accettata",
        "contestata",
        "rettificata",
        "rifiutata",
      ],
      purchase_delivery_line_type: [
        "ordinata",
        "aggiunta_fornitore",
        "sostituzione",
      ],
      purchase_delivery_origin: [
        "fornitore_b2b",
        "fornitore_link_esterno",
        "operatore_interno",
      ],
      purchase_delivery_status: [
        "bozza",
        "dichiarata",
        "in_contestazione",
        "accettata",
        "chiusa_con_rifiuti",
      ],
      purchase_dispute_reason: [
        "quantita_inferiore",
        "quantita_superiore",
        "non_consegnato",
        "non_ordinato",
        "qualita",
        "pezzatura",
        "altro",
      ],
      purchase_dispute_status: [
        "aperta",
        "risolta_accettata",
        "risolta_rettificata",
        "risolta_rifiutata",
      ],
      purchase_order_status: [
        "bozza",
        "inviato",
        "parzialmente_consegnato",
        "consegnato",
        "chiuso",
        "annullato",
      ],
      relation_origin: ["invito_fornitore", "richiesta_cliente"],
      relation_status: [
        "in_attesa",
        "attivo",
        "sospeso",
        "revocato",
        "rifiutato",
      ],
      sale_conversion_type: ["esatta", "indicativa"],
      shopping_list_item_origin: ["manuale", "fabbisogno", "inventario"],
      shopping_list_status: ["aperta", "confermata", "chiusa", "annullata"],
      stock_lot_status: ["disponibile", "esaurito", "bloccato"],
      unit_usage: ["acquisto", "vendita", "entrambi"],
    },
  },
} as const
