export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      accounts: {
        Row: {
          account_type: string;
          created_at: string;
          email: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          account_type?: string;
          created_at?: string;
          email: string;
          id: string;
        };
        Update: {
          account_type?: string;
          created_at?: string;
          email?: string;
          id?: string;
        };
        Relationships: [];
      };
      activities: {
        Row: {
          address_id: string;
          category: string;
          created_at: string;
          description: string | null;
          end_date: string | null;
          event_type: string | null;
          id: string;
          is_tutor: boolean;
          max_participants: number | null;
          photo_path: string | null;
          price: number;
          price_period: string;
          provider_id: string;
          schedule: Json | null;
          search_normalized: string;
          start_date: string | null;
          status: string;
          target_age_ranges: string[];
          title: string;
          type: string;
          unlimited_participants: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address_id: string;
          category: string;
          created_at?: string;
          description?: string | null;
          end_date?: string | null;
          event_type?: string | null;
          id?: string;
          is_tutor?: boolean;
          max_participants?: number | null;
          photo_path?: string | null;
          price: number;
          price_period: string;
          provider_id?: string;
          schedule?: Json | null;
          search_normalized?: string;
          start_date?: string | null;
          status?: string;
          target_age_ranges: string[];
          title: string;
          type?: string;
          unlimited_participants?: boolean;
          updated_at?: string;
        };
        Update: {
          address_id?: string;
          category?: string;
          created_at?: string;
          description?: string | null;
          end_date?: string | null;
          event_type?: string | null;
          id?: string;
          is_tutor?: boolean;
          max_participants?: number | null;
          photo_path?: string | null;
          price?: number;
          price_period?: string;
          provider_id?: string;
          schedule?: Json | null;
          search_normalized?: string;
          start_date?: string | null;
          status?: string;
          target_age_ranges?: string[];
          title?: string;
          type?: string;
          unlimited_participants?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activities_address_fkey";
            columns: ["address_id", "provider_id"];
            isOneToOne: false;
            referencedRelation: "addresses";
            referencedColumns: ["id", "provider_id"];
          },
          {
            foreignKeyName: "activities_category_fkey";
            columns: ["category"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["name"];
          },
          {
            foreignKeyName: "activities_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
        ];
      };
      activity_review_photos: {
        Row: {
          created_at: string;
          id: string;
          position: number;
          review_id: string;
          storage_path: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          position: number;
          review_id: string;
          storage_path: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          position?: number;
          review_id?: string;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activity_review_photos_review_id_fkey";
            columns: ["review_id"];
            isOneToOne: false;
            referencedRelation: "activity_reviews";
            referencedColumns: ["id"];
          },
        ];
      };
      activity_reviews: {
        Row: {
          activity_id: string;
          author_id: string;
          body: string | null;
          created_at: string;
          family_group_id: string;
          id: string;
          rating: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          activity_id: string;
          author_id?: string;
          body?: string | null;
          created_at?: string;
          family_group_id: string;
          id?: string;
          rating: number;
          updated_at?: string;
        };
        Update: {
          activity_id?: string;
          author_id?: string;
          body?: string | null;
          created_at?: string;
          family_group_id?: string;
          id?: string;
          rating?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activity_reviews_activity_id_fkey";
            columns: ["activity_id"];
            isOneToOne: false;
            referencedRelation: "activities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_reviews_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_reviews_family_group_id_fkey";
            columns: ["family_group_id"];
            isOneToOne: false;
            referencedRelation: "family_groups";
            referencedColumns: ["id"];
          },
        ];
      };
      addresses: {
        Row: {
          address: string | null;
          city: string;
          country: string | null;
          created_at: string;
          door: string | null;
          floor: string | null;
          id: string;
          location: unknown;
          number: string | null;
          postal_code: string | null;
          provider_id: string;
          province: string | null;
          street: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          city: string;
          country?: string | null;
          created_at?: string;
          door?: string | null;
          floor?: string | null;
          id?: string;
          location?: unknown;
          number?: string | null;
          postal_code?: string | null;
          provider_id?: string;
          province?: string | null;
          street?: string | null;
        };
        Update: {
          address?: string | null;
          city?: string;
          country?: string | null;
          created_at?: string;
          door?: string | null;
          floor?: string | null;
          id?: string;
          location?: unknown;
          number?: string | null;
          postal_code?: string | null;
          provider_id?: string;
          province?: string | null;
          street?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "addresses_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_recommendation_cache: {
        Row: {
          cache_key: string;
          created_at: string;
          expires_at: string;
          result: NonNullable<Json>;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          cache_key: string;
          created_at?: string;
          expires_at: string;
          result: NonNullable<Json>;
          user_id: string;
        };
        Update: {
          cache_key?: string;
          created_at?: string;
          expires_at?: string;
          result?: NonNullable<Json>;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_recommendation_cache_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_recommendation_requests: {
        Row: {
          id: string;
          requested_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          requested_at?: string;
          user_id: string;
        };
        Update: {
          id?: string;
          requested_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_recommendation_requests_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
        ];
      };
      categories: {
        Row: {
          category_type: string;
          id: string;
          label_ca: string;
          label_en: string;
          label_es: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          category_type: string;
          id?: string;
          label_ca: string;
          label_en: string;
          label_es: string;
          name: string;
        };
        Update: {
          category_type?: string;
          id?: string;
          label_ca?: string;
          label_en?: string;
          label_es?: string;
          name?: string;
        };
        Relationships: [];
      };
      content_translations: {
        Row: {
          description: string;
          locale: string;
          provider_id: string;
          source_hash: string;
        };
        ComputedFields: never;
        Insert: {
          description: string;
          locale: string;
          provider_id: string;
          source_hash: string;
        };
        Update: {
          description?: string;
          locale?: string;
          provider_id?: string;
          source_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: "content_translations_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "provider_profiles";
            referencedColumns: ["provider_id"];
          },
        ];
      };
      conversations: {
        Row: {
          context: string;
          created_at: string;
          customer_id: string;
          enrolment_request_id: string | null;
          id: string;
          last_message_at: string | null;
          marketplace_item_id: string | null;
          owner_id: string;
        };
        ComputedFields: never;
        Insert: {
          context: string;
          created_at?: string;
          customer_id: string;
          enrolment_request_id?: string | null;
          id?: string;
          last_message_at?: string | null;
          marketplace_item_id?: string | null;
          owner_id: string;
        };
        Update: {
          context?: string;
          created_at?: string;
          customer_id?: string;
          enrolment_request_id?: string | null;
          id?: string;
          last_message_at?: string | null;
          marketplace_item_id?: string | null;
          owner_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "conversations_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversations_enrolment_request_id_fkey";
            columns: ["enrolment_request_id"];
            isOneToOne: true;
            referencedRelation: "enrolment_requests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversations_marketplace_item_id_fkey";
            columns: ["marketplace_item_id"];
            isOneToOne: false;
            referencedRelation: "marketplace_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversations_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
        ];
      };
      enrolment_acceptance_notices: {
        Row: {
          enrolment_request_id: string;
          notified_at: string | null;
          seen_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          enrolment_request_id: string;
          notified_at?: string | null;
          seen_at?: string | null;
        };
        Update: {
          enrolment_request_id?: string;
          notified_at?: string | null;
          seen_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "enrolment_acceptance_notices_enrolment_request_id_fkey";
            columns: ["enrolment_request_id"];
            isOneToOne: true;
            referencedRelation: "enrolment_requests";
            referencedColumns: ["id"];
          },
        ];
      };
      enrolment_requests: {
        Row: {
          activity_id: string;
          created_at: string;
          customer_id: string;
          family_profile_id: string;
          id: string;
          message: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          activity_id: string;
          created_at?: string;
          customer_id: string;
          family_profile_id: string;
          id?: string;
          message?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          activity_id?: string;
          created_at?: string;
          customer_id?: string;
          family_profile_id?: string;
          id?: string;
          message?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "enrolment_requests_activity_id_fkey";
            columns: ["activity_id"];
            isOneToOne: false;
            referencedRelation: "activities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "enrolment_requests_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "enrolment_requests_family_profile_id_fkey";
            columns: ["family_profile_id"];
            isOneToOne: false;
            referencedRelation: "family_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      family_group_members: {
        Row: {
          account_id: string;
          created_at: string;
          family_group_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          created_at?: string;
          family_group_id: string;
        };
        Update: {
          account_id?: string;
          created_at?: string;
          family_group_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "family_group_members_account_id_fkey";
            columns: ["account_id"];
            isOneToOne: true;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "family_group_members_family_group_id_fkey";
            columns: ["family_group_id"];
            isOneToOne: false;
            referencedRelation: "family_groups";
            referencedColumns: ["id"];
          },
        ];
      };
      family_groups: {
        Row: {
          city: string | null;
          created_at: string;
          id: string;
          location: unknown;
        };
        ComputedFields: never;
        Insert: {
          city?: string | null;
          created_at?: string;
          id?: string;
          location?: unknown;
        };
        Update: {
          city?: string | null;
          created_at?: string;
          id?: string;
          location?: unknown;
        };
        Relationships: [];
      };
      family_invitations: {
        Row: {
          created_at: string;
          created_by: string;
          expires_at: string;
          family_group_id: string;
          token: string;
          used_at: string | null;
          used_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by: string;
          expires_at?: string;
          family_group_id: string;
          token?: string;
          used_at?: string | null;
          used_by?: string | null;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          expires_at?: string;
          family_group_id?: string;
          token?: string;
          used_at?: string | null;
          used_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "family_invitations_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "family_invitations_family_group_id_fkey";
            columns: ["family_group_id"];
            isOneToOne: false;
            referencedRelation: "family_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "family_invitations_used_by_fkey";
            columns: ["used_by"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
        ];
      };
      family_profiles: {
        Row: {
          avatar_background: Database["public"]["Enums"]["family_avatar_background"];
          avatar_hair_color: Database["public"]["Enums"]["family_avatar_hair_color"];
          avatar_hairstyle: Database["public"]["Enums"]["family_avatar_hairstyle"] | null;
          avatar_photo: string | null;
          avatar_shirt_color: Database["public"]["Enums"]["family_avatar_shirt_color"];
          avatar_skin_tone: Database["public"]["Enums"]["family_avatar_skin_tone"];
          created_at: string;
          date_of_birth: string;
          family_group_id: string;
          first_name: string;
          id: string;
          interests: string[];
          role: Database["public"]["Enums"]["family_profile_role"];
        };
        ComputedFields: never;
        Insert: {
          avatar_background?: Database["public"]["Enums"]["family_avatar_background"];
          avatar_hair_color?: Database["public"]["Enums"]["family_avatar_hair_color"];
          avatar_hairstyle?: Database["public"]["Enums"]["family_avatar_hairstyle"] | null;
          avatar_photo?: string | null;
          avatar_shirt_color?: Database["public"]["Enums"]["family_avatar_shirt_color"];
          avatar_skin_tone?: Database["public"]["Enums"]["family_avatar_skin_tone"];
          created_at?: string;
          date_of_birth: string;
          family_group_id: string;
          first_name: string;
          id?: string;
          interests?: string[];
          role?: Database["public"]["Enums"]["family_profile_role"];
        };
        Update: {
          avatar_background?: Database["public"]["Enums"]["family_avatar_background"];
          avatar_hair_color?: Database["public"]["Enums"]["family_avatar_hair_color"];
          avatar_hairstyle?: Database["public"]["Enums"]["family_avatar_hairstyle"] | null;
          avatar_photo?: string | null;
          avatar_shirt_color?: Database["public"]["Enums"]["family_avatar_shirt_color"];
          avatar_skin_tone?: Database["public"]["Enums"]["family_avatar_skin_tone"];
          created_at?: string;
          date_of_birth?: string;
          family_group_id?: string;
          first_name?: string;
          id?: string;
          interests?: string[];
          role?: Database["public"]["Enums"]["family_profile_role"];
        };
        Relationships: [
          {
            foreignKeyName: "family_profiles_family_group_id_fkey";
            columns: ["family_group_id"];
            isOneToOne: false;
            referencedRelation: "family_groups";
            referencedColumns: ["id"];
          },
        ];
      };
      favourites: {
        Row: {
          activity_id: string;
          created_at: string;
          family_profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          activity_id: string;
          created_at?: string;
          family_profile_id: string;
        };
        Update: {
          activity_id?: string;
          created_at?: string;
          family_profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "favourites_activity_id_fkey";
            columns: ["activity_id"];
            isOneToOne: false;
            referencedRelation: "activities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "favourites_family_profile_id_fkey";
            columns: ["family_profile_id"];
            isOneToOne: false;
            referencedRelation: "family_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      languages: {
        Row: {
          activity_id: string;
          id: string;
          language: string;
          level: string;
        };
        ComputedFields: never;
        Insert: {
          activity_id: string;
          id?: string;
          language: string;
          level: string;
        };
        Update: {
          activity_id?: string;
          id?: string;
          language?: string;
          level?: string;
        };
        Relationships: [
          {
            foreignKeyName: "languages_activity_id_fkey";
            columns: ["activity_id"];
            isOneToOne: false;
            referencedRelation: "activities";
            referencedColumns: ["id"];
          },
        ];
      };
      listing_ai_cache: {
        Row: {
          cache_key: string;
          created_at: string;
          expires_at: string;
          result: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          cache_key: string;
          created_at?: string;
          expires_at: string;
          result: NonNullable<Json>;
        };
        Update: {
          cache_key?: string;
          created_at?: string;
          expires_at?: string;
          result?: NonNullable<Json>;
        };
        Relationships: [];
      };
      listing_ai_requests: {
        Row: {
          id: string;
          requested_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          requested_at?: string;
          user_id: string;
        };
        Update: {
          id?: string;
          requested_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "listing_ai_requests_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
        ];
      };
      marketplace_items: {
        Row: {
          category: string;
          clothing_size: string | null;
          created_at: string;
          description: string | null;
          id: string;
          photos: string[];
          price: number;
          seller_id: string;
          shoe_size: number | null;
          status: string;
          title: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          clothing_size?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          photos: string[];
          price: number;
          seller_id?: string;
          shoe_size?: number | null;
          status?: string;
          title: string;
          type: string;
        };
        Update: {
          category?: string;
          clothing_size?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          photos?: string[];
          price?: number;
          seller_id?: string;
          shoe_size?: number | null;
          status?: string;
          title?: string;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "marketplace_items_category_fkey";
            columns: ["category"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["name"];
          },
          {
            foreignKeyName: "marketplace_items_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          body: string;
          conversation_id: string;
          created_at: string;
          id: string;
          sender_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          conversation_id: string;
          created_at?: string;
          id?: string;
          sender_id?: string;
        };
        Update: {
          body?: string;
          conversation_id?: string;
          created_at?: string;
          id?: string;
          sender_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
        ];
      };
      notification_log: {
        Row: {
          account_id: string;
          activity_id: string;
          body: string;
          id: string;
          sent_at: string;
          sent_on: string;
          source: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          activity_id: string;
          body: string;
          id?: string;
          sent_at?: string;
          sent_on?: string;
          source: string;
          title: string;
        };
        Update: {
          account_id?: string;
          activity_id?: string;
          body?: string;
          id?: string;
          sent_at?: string;
          sent_on?: string;
          source?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_log_account_id_fkey";
            columns: ["account_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notification_log_activity_id_fkey";
            columns: ["activity_id"];
            isOneToOne: false;
            referencedRelation: "activities";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount_cents: number;
          created_at: string;
          currency: string;
          enrolment_request_id: string;
          id: string;
          paid_at: string | null;
          price_period: string;
          status: string;
          stripe_payment_intent_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          created_at?: string;
          currency?: string;
          enrolment_request_id: string;
          id?: string;
          paid_at?: string | null;
          price_period: string;
          status?: string;
          stripe_payment_intent_id: string;
          updated_at?: string;
        };
        Update: {
          amount_cents?: number;
          created_at?: string;
          currency?: string;
          enrolment_request_id?: string;
          id?: string;
          paid_at?: string | null;
          price_period?: string;
          status?: string;
          stripe_payment_intent_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_enrolment_request_id_fkey";
            columns: ["enrolment_request_id"];
            isOneToOne: false;
            referencedRelation: "enrolment_requests";
            referencedColumns: ["id"];
          },
        ];
      };
      photo_background_requests: {
        Row: {
          id: string;
          requested_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          requested_at?: string;
          user_id: string;
        };
        Update: {
          id?: string;
          requested_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photo_background_requests_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
        ];
      };
      provider_profiles: {
        Row: {
          approved_at: string | null;
          approved_description: string | null;
          approved_headline: string | null;
          description: string;
          generated_at: string;
          headline: string;
          id: string;
          model: string;
          provider_id: string;
          sheet_updated_at: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          approved_at?: string | null;
          approved_description?: string | null;
          approved_headline?: string | null;
          description: string;
          generated_at?: string;
          headline: string;
          id?: string;
          model: string;
          provider_id?: string;
          sheet_updated_at?: string | null;
          status?: string;
        };
        Update: {
          approved_at?: string | null;
          approved_description?: string | null;
          approved_headline?: string | null;
          description?: string;
          generated_at?: string;
          headline?: string;
          id?: string;
          model?: string;
          provider_id?: string;
          sheet_updated_at?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "provider_profiles_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: true;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
        ];
      };
      push_tokens: {
        Row: {
          account_id: string;
          created_at: string;
          id: string;
          last_seen_at: string;
          platform: string;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          account_id?: string;
          created_at?: string;
          id?: string;
          last_seen_at?: string;
          platform: string;
          token: string;
        };
        Update: {
          account_id?: string;
          created_at?: string;
          id?: string;
          last_seen_at?: string;
          platform?: string;
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "push_tokens_account_id_fkey";
            columns: ["account_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
        ];
      };
      search_interests: {
        Row: {
          account_id: string;
          category: string;
          created_at: string;
          last_searched_at: string;
        };
        ComputedFields: never;
        Insert: {
          account_id?: string;
          category: string;
          created_at?: string;
          last_searched_at?: string;
        };
        Update: {
          account_id?: string;
          category?: string;
          created_at?: string;
          last_searched_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "search_interests_account_id_fkey";
            columns: ["account_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "search_interests_category_fkey";
            columns: ["category"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["name"];
          },
        ];
      };
      search_summary_cache: {
        Row: {
          cache_key: string;
          created_at: string;
          expires_at: string;
          summary: string;
        };
        ComputedFields: never;
        Insert: {
          cache_key: string;
          created_at?: string;
          expires_at: string;
          summary: string;
        };
        Update: {
          cache_key?: string;
          created_at?: string;
          expires_at?: string;
          summary?: string;
        };
        Relationships: [];
      };
      search_summary_requests: {
        Row: {
          id: string;
          requested_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          requested_at?: string;
          user_id: string;
        };
        Update: {
          id?: string;
          requested_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "search_summary_requests_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
        ];
      };
      technical_sheets: {
        Row: {
          activity_types: string[];
          address_id: string;
          created_at: string;
          description: string | null;
          email: string | null;
          facilities: string[];
          id: string;
          name: string;
          phone_number: string | null;
          provider_id: string;
          provider_type: string;
          updated_at: string;
          website: string | null;
        };
        ComputedFields: never;
        Insert: {
          activity_types: string[];
          address_id: string;
          created_at?: string;
          description?: string | null;
          email?: string | null;
          facilities?: string[];
          id?: string;
          name: string;
          phone_number?: string | null;
          provider_id?: string;
          provider_type: string;
          updated_at?: string;
          website?: string | null;
        };
        Update: {
          activity_types?: string[];
          address_id?: string;
          created_at?: string;
          description?: string | null;
          email?: string | null;
          facilities?: string[];
          id?: string;
          name?: string;
          phone_number?: string | null;
          provider_id?: string;
          provider_type?: string;
          updated_at?: string;
          website?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "technical_sheets_address_fkey";
            columns: ["address_id", "provider_id"];
            isOneToOne: false;
            referencedRelation: "addresses";
            referencedColumns: ["id", "provider_id"];
          },
          {
            foreignKeyName: "technical_sheets_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_enrolment_request: {
        Args: { p_request_id: string };
        Returns: undefined;
      };
      accept_family_invitation: { Args: { p_token: string }; Returns: string };
      activities_in_bbox: {
        Args: {
          p_age_max?: number;
          p_age_min?: number;
          p_categories?: string[];
          p_city?: string;
          p_limit?: number;
          p_max_lat: number;
          p_max_lng: number;
          p_min_lat: number;
          p_min_lng: number;
          p_postal_code?: string;
          p_price_max?: number;
          p_price_min?: number;
          p_price_period?: string;
          p_query?: string;
          p_types?: string[];
        };
        Returns: {
          category: string;
          end_date: string;
          id: string;
          latitude: number;
          longitude: number;
          photo_path: string;
          price: number;
          price_period: string;
          start_date: string;
          title: string;
          total_count: number;
          type: string;
        }[];
      };
      activity_capacity: {
        Args: { p_activity_id: string };
        Returns: {
          available_places: number;
          max_participants: number;
          taken_places: number;
        }[];
      };
      activity_publication_issues: {
        Args: { p_activity_id: string };
        Returns: string[];
      };
      activity_ratings: {
        Args: { p_activity_ids: string[] };
        Returns: {
          activity_id: string;
          average_rating: number;
          review_count: number;
        }[];
      };
      age_bracket: { Args: { p_years: number }; Returns: string };
      available_activity_filters: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      can_publish_activity: {
        Args: { p_activity_id: string };
        Returns: boolean;
      };
      cancel_enrolment_request: {
        Args: { p_request_id: string };
        Returns: undefined;
      };
      claim_enrolment_acceptance_notification: {
        Args: { p_provider_id: string; p_request_id: string };
        Returns: {
          activity_title: string;
          language: string;
          token: string;
        }[];
      };
      claim_notifications: {
        Args: {
          p_account_ids: string[];
          p_activity_id: string;
          p_body: string;
          p_source: string;
          p_title: string;
        };
        Returns: string[];
      };
      count_search_activities: {
        Args: {
          p_age_max?: number;
          p_age_min?: number;
          p_categories?: string[];
          p_city?: string;
          p_postal_code?: string;
          p_price_max?: number;
          p_price_min?: number;
          p_price_period?: string;
          p_query?: string;
        };
        Returns: number;
      };
      create_family_invitation: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      discard_profile_changes: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      enrolment_paid_at: { Args: { p_request_id: string }; Returns: string };
      family_location_grid: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      has_accepted_enrolment: {
        Args: { p_activity_id: string };
        Returns: boolean;
      };
      is_company: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_conversation_open: {
        Args: { p_conversation_id: string };
        Returns: boolean;
      };
      is_conversation_participant: {
        Args: { p_conversation_id: string };
        Returns: boolean;
      };
      is_family_member: { Args: { group_id: string }; Returns: boolean };
      is_family_profile_member: {
        Args: { p_family_profile_id: string };
        Returns: boolean;
      };
      is_my_family_review: { Args: { p_review_id: string }; Returns: boolean };
      is_my_review_folder: { Args: { p_name: string }; Returns: boolean };
      is_review_author: { Args: { p_review_id: string }; Returns: boolean };
      is_valid_activity_photo: {
        Args: { p_path: string; p_provider_id: string };
        Returns: boolean;
      };
      is_valid_marketplace_photos: {
        Args: { p_photos: string[]; p_seller_id: string };
        Returns: boolean;
      };
      is_valid_schedule: { Args: { schedule: Json }; Returns: boolean };
      list_activity_reviews: {
        Args: { p_activity_id: string; p_limit?: number; p_offset?: number };
        Returns: {
          body: string;
          created_at: string;
          id: string;
          is_mine: boolean;
          is_my_family: boolean;
          photo_paths: string[];
          rating: number;
          updated_at: string;
        }[];
      };
      mark_enrolments_seen: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      mark_payment_succeeded: {
        Args: {
          p_amount_cents: number;
          p_paid_at: string;
          p_payment_intent_id: string;
        };
        Returns: string;
      };
      marketplace_max_price: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      my_activity_review: {
        Args: { p_activity_id: string };
        Returns: {
          body: string;
          can_review: boolean;
          is_mine: boolean;
          photo_paths: string[];
          rating: number;
          review_id: string;
        }[];
      };
      my_conversations: {
        Args: { p_context?: string; p_limit?: number; p_offset?: number };
        Returns: {
          context: string;
          created_at: string;
          enrolment_request_id: string;
          id: string;
          is_open: boolean;
          is_owner: boolean;
          last_message: string;
          last_message_at: string;
          last_message_sender_id: string;
          marketplace_item_id: string;
          other_name: string;
          subject: string;
        }[];
      };
      my_enrolment_requests: {
        Args: { p_limit?: number; p_offset?: number };
        Returns: {
          activity_available: boolean;
          activity_category: string;
          activity_end_date: string;
          activity_id: string;
          activity_photo_path: string;
          activity_price: number;
          activity_price_period: string;
          activity_start_date: string;
          activity_title: string;
          created_at: string;
          family_profile_id: string;
          family_profile_name: string;
          id: string;
          message: string;
          paid_at: string;
          status: string;
          updated_at: string;
        }[];
      };
      my_family_group_id: { Args: Record<PropertyKey, never>; Returns: string };
      my_favourites: {
        Args: {
          p_family_profile_id: string;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: {
          activity_id: string;
          available: boolean;
          category: string;
          created_at: string;
          end_date: string;
          photo_path: string;
          price: number;
          price_period: string;
          provider_name: string;
          start_date: string;
          target_age_ranges: string[];
          title: string;
          type: string;
        }[];
      };
      my_profile_is_outdated: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      notification_recipients: {
        Args: { p_activity_id: string };
        Returns: {
          account_id: string;
          language: string;
          token: string;
        }[];
      };
      prepare_enrolment_payment: {
        Args: { p_request_id: string };
        Returns: {
          activity_id: string;
          activity_title: string;
          amount_cents: number;
          pending_amount_cents: number;
          pending_payment_intent_id: string;
          price_period: string;
        }[];
      };
      provider_activity_capacities: {
        Args: Record<PropertyKey, never>;
        Returns: {
          activity_id: string;
          activity_title: string;
          available_places: number;
          max_participants: number;
          taken_places: number;
        }[];
      };
      provider_enrolled_family_profiles: {
        Args: { p_activity_id: string };
        Returns: {
          age_years: number;
          first_name: string;
        }[];
      };
      provider_enrolment_requests: {
        Args: {
          p_activity_id?: string;
          p_limit?: number;
          p_offset?: number;
          p_status?: string;
        };
        Returns: {
          activity_category: string;
          activity_id: string;
          activity_photo_path: string;
          activity_title: string;
          created_at: string;
          customer_email: string;
          family_profile_age: number;
          family_profile_name: string;
          id: string;
          message: string;
          paid_at: string;
          status: string;
          updated_at: string;
        }[];
      };
      public_approved_provider_profiles: {
        Args: Record<PropertyKey, never>;
        Returns: {
          description: string;
          headline: string;
          provider_id: string;
        }[];
      };
      public_provider_contacts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          email: string;
          name: string;
          phone_number: string;
          provider_id: string;
          website: string;
        }[];
      };
      publication_issues: {
        Args: {
          p_activity_id: string;
          p_address_id: string;
          p_category: string;
          p_end_date: string;
          p_is_tutor: boolean;
          p_provider_id: string;
          p_start_date: string;
          p_type: string;
        };
        Returns: string[];
      };
      recommend_activities: {
        Args: { p_limit?: number; p_offset?: number; p_profile_id?: string };
        Returns: {
          activity_id: string;
          distance_meters: number;
          matched_count: number;
          matched_profiles: Json;
          schedule_conflict: boolean;
        }[];
      };
      register_ai_recommendation_request: {
        Args: {
          p_max_requests: number;
          p_user_id: string;
          p_window_minutes: number;
        };
        Returns: boolean;
      };
      register_listing_ai_request: {
        Args: {
          p_max_requests: number;
          p_user_id: string;
          p_window_minutes: number;
        };
        Returns: boolean;
      };
      register_photo_background_request: {
        Args: {
          p_max_requests: number;
          p_user_id: string;
          p_window_minutes: number;
        };
        Returns: boolean;
      };
      register_push_token: {
        Args: { p_platform: string; p_token: string };
        Returns: undefined;
      };
      register_search_summary_request: {
        Args: {
          p_max_requests: number;
          p_user_id: string;
          p_window_minutes: number;
        };
        Returns: boolean;
      };
      reject_enrolment_request: {
        Args: { p_request_id: string };
        Returns: undefined;
      };
      save_activity_with_languages: {
        Args: { p_activity: Json; p_activity_id?: string; p_languages: Json };
        Returns: string;
      };
      save_search_interest: {
        Args: { p_category: string };
        Returns: undefined;
      };
      search_activities: {
        Args: {
          p_age_max?: number;
          p_age_min?: number;
          p_categories?: string[];
          p_city?: string;
          p_limit?: number;
          p_offset?: number;
          p_postal_code?: string;
          p_price_max?: number;
          p_price_min?: number;
          p_price_period?: string;
          p_query?: string;
        };
        Returns: {
          address_id: string;
          category: string;
          created_at: string;
          description: string | null;
          end_date: string | null;
          event_type: string | null;
          id: string;
          is_tutor: boolean;
          max_participants: number | null;
          photo_path: string | null;
          price: number;
          price_period: string;
          provider_id: string;
          schedule: Json | null;
          search_normalized: string;
          start_date: string | null;
          status: string;
          target_age_ranges: string[];
          title: string;
          type: string;
          unlimited_participants: boolean;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "activities";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      search_activity_matches: {
        Args: {
          p_age_max: number;
          p_age_min: number;
          p_categories: string[];
          p_city: string;
          p_postal_code: string;
          p_price_max: number;
          p_price_min: number;
          p_price_period: string;
          p_query: string;
        };
        Returns: {
          activity_id: string;
          relevance: number;
        }[];
      };
      search_marketplace_items: {
        Args: {
          p_categories?: string[];
          p_clothing_size?: string;
          p_limit?: number;
          p_price_max?: number;
          p_price_min?: number;
          p_query?: string;
          p_shoe_size?: number;
          p_type?: string;
        };
        Returns: {
          category: string;
          clothing_size: string | null;
          created_at: string;
          description: string | null;
          id: string;
          photos: string[];
          price: number;
          seller_id: string;
          shoe_size: number | null;
          status: string;
          title: string;
          type: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "marketplace_items";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      send_enrolment_request: {
        Args: {
          p_activity_id: string;
          p_family_profile_id: string;
          p_message?: string;
        };
        Returns: string;
      };
      set_family_location: {
        Args: { p_city: string; p_latitude: number; p_longitude: number };
        Returns: undefined;
      };
      start_enrolment_conversation: {
        Args: { p_request_id: string };
        Returns: string;
      };
      start_marketplace_conversation: {
        Args: { p_item_id: string };
        Returns: string;
      };
      unseen_enrolments_count: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
    };
    Enums: {
      family_avatar_background: "lavender" | "blue" | "green" | "peach" | "pink" | "yellow";
      family_avatar_hair_color: "black" | "brown" | "blonde" | "red" | "gray";
      family_avatar_hairstyle: "short" | "side_part" | "bob" | "long" | "curly" | "bun" | "ponytail" | "braids" | "mohawk" | "shaved";
      family_avatar_shirt_color: "turquoise" | "purple" | "blue" | "green" | "pink" | "red" | "yellow";
      family_avatar_skin_tone: "very_light" | "light" | "medium_light" | "medium" | "medium_dark" | "dark";
      family_profile_role: "father" | "mother" | "son" | "daughter" | "other";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      family_avatar_background: ["lavender", "blue", "green", "peach", "pink", "yellow"],
      family_avatar_hair_color: ["black", "brown", "blonde", "red", "gray"],
      family_avatar_hairstyle: ["short", "side_part", "bob", "long", "curly", "bun", "ponytail", "braids", "mohawk", "shaved"],
      family_avatar_shirt_color: ["turquoise", "purple", "blue", "green", "pink", "red", "yellow"],
      family_avatar_skin_tone: ["very_light", "light", "medium_light", "medium", "medium_dark", "dark"],
      family_profile_role: ["father", "mother", "son", "daughter", "other"],
    },
  },
} as const;
