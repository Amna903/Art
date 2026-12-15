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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      analytics_events: {
        Row: {
          id: number
          created_at: string
          type: string
          visitor_id: string
          is_returning: boolean
          path: string | null
          artwork_slug: string | null
          artwork_title: string | null
          artist_slug: string | null
          artist_name: string | null
          country: string | null
          city: string | null
          referrer_host: string | null
          utm_source: string | null
          utm_medium: string | null
          utm_campaign: string | null
        }
        Insert: {
          created_at?: string
          type: string
          visitor_id: string
          is_returning?: boolean
          path?: string | null
          artwork_slug?: string | null
          artwork_title?: string | null
          artist_slug?: string | null
          artist_name?: string | null
          country?: string | null
          city?: string | null
          referrer_host?: string | null
          utm_source?: string | null
          utm_medium?: string | null
          utm_campaign?: string | null
        }
        Update: Partial<Database["public"]["Tables"]["analytics_events"]["Insert"]>
        Relationships: []
      }
      analytics_campaigns: {
        Row: {
          id: string
          name: string
          kind: "campaign" | "exhibition"
          starts_on: string
          ends_on: string
          utm_campaign: string | null
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          kind?: "campaign" | "exhibition"
          starts_on: string
          ends_on: string
          utm_campaign?: string | null
          notes?: string | null
          created_at?: string
        }
        Update: Partial<Database["public"]["Tables"]["analytics_campaigns"]["Insert"]>
        Relationships: []
      }
      artworks: {
        Row: {
          parcel_length_cm: number | null
          parcel_width_cm: number | null
          parcel_height_cm: number | null
          parcel_weight_kg: number | null
          translations: Json
          artist_id: string
          managed_artist_id: string | null
          country: string | null
          created_at: string
          description: string | null
          dimensions: string | null
          reference_number: string | null
          signature: string | null
          id: string
          image_phash: string | null
          image_url: string
          thumb_base: string | null
          medium: string | null
          originality_checked_at: string | null
          originality_report: Json | null
          originality_score: number | null
          originality_status: Database["public"]["Enums"]["originality_status"]
          price_usd: number
          slug: string
          status: Database["public"]["Enums"]["artwork_status"]
          title: string
          updated_at: string
          year: number | null
        }
        Insert: {
          parcel_length_cm?: number | null
          parcel_width_cm?: number | null
          parcel_height_cm?: number | null
          parcel_weight_kg?: number | null
          translations?: Json
          artist_id: string
          managed_artist_id?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          dimensions?: string | null
          reference_number?: string | null
          signature?: string | null
          id?: string
          image_phash?: string | null
          image_url?: string
          thumb_base?: string | null
          medium?: string | null
          originality_checked_at?: string | null
          originality_report?: Json | null
          originality_score?: number | null
          originality_status?: Database["public"]["Enums"]["originality_status"]
          price_usd?: number
          slug: string
          status?: Database["public"]["Enums"]["artwork_status"]
          title: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          parcel_length_cm?: number | null
          parcel_width_cm?: number | null
          parcel_height_cm?: number | null
          parcel_weight_kg?: number | null
          translations?: Json
          artist_id?: string
          managed_artist_id?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          dimensions?: string | null
          reference_number?: string | null
          signature?: string | null
          id?: string
          image_phash?: string | null
          image_url?: string
          thumb_base?: string | null
          medium?: string | null
          originality_checked_at?: string | null
          originality_report?: Json | null
          originality_score?: number | null
          originality_status?: Database["public"]["Enums"]["originality_status"]
          price_usd?: number
          slug?: string
          status?: Database["public"]["Enums"]["artwork_status"]
          title?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: []
      }
      collections: {
        Row: {
          translations: Json
          id: string
          title: string
          slug: string
          description: string | null
          cover_image_url: string
          created_at: string
          updated_at: string
        }
        Insert: {
          translations?: Json
          id?: string
          title: string
          slug: string
          description?: string | null
          cover_image_url?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          translations?: Json
          id?: string
          title?: string
          slug?: string
          description?: string | null
          cover_image_url?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      collection_artworks: {
        Row: {
          collection_id: string
          artwork_id: string
          created_at: string
        }
        Insert: {
          collection_id: string
          artwork_id: string
          created_at?: string
        }
        Update: {
          collection_id?: string
          artwork_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "collection_artworks_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_artworks_artwork_id_fkey"
            columns: ["artwork_id"]
            isOneToOne: false
            referencedRelation: "artworks"
            referencedColumns: ["id"]
          },
        ]
      }
      country_sounds: {
        Row: {
          audio_url: string
          country_slug: string
          created_at: string
          title: string | null
          updated_at: string
          uploaded_by: string | null
        }
        Insert: {
          audio_url: string
          country_slug: string
          created_at?: string
          title?: string | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          audio_url?: string
          country_slug?: string
          created_at?: string
          title?: string | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      enquiries: {
        Row: {
          id: string
          artwork_slug: string
          artwork_title: string
          artist_name: string | null
          name: string
          email: string
          message: string | null
          status: Database["public"]["Enums"]["enquiry_status"]
          user_id: string | null
          quoted_price: number | null
          quote_token: string | null
          quote_token_expires_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          artwork_slug: string
          artwork_title: string
          artist_name?: string | null
          name: string
          email: string
          message?: string | null
          status?: Database["public"]["Enums"]["enquiry_status"]
          user_id?: string | null
          quoted_price?: number | null
          quote_token?: string | null
          quote_token_expires_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          artwork_slug?: string
          artwork_title?: string
          artist_name?: string | null
          name?: string
          email?: string
          message?: string | null
          status?: Database["public"]["Enums"]["enquiry_status"]
          user_id?: string | null
          quoted_price?: number | null
          quote_token?: string | null
          quote_token_expires_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      exhibitions: {
        Row: {
          translations: Json
          id: string
          title: string
          slug: string
          description: string | null
          cover_image_url: string
          location: string | null
          date_label: string | null
          status: Database["public"]["Enums"]["exhibition_status"]
          country: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          translations?: Json
          id?: string
          title: string
          slug: string
          description?: string | null
          cover_image_url?: string
          location?: string | null
          date_label?: string | null
          status?: Database["public"]["Enums"]["exhibition_status"]
          country?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          translations?: Json
          id?: string
          title?: string
          slug?: string
          description?: string | null
          cover_image_url?: string
          location?: string | null
          date_label?: string | null
          status?: Database["public"]["Enums"]["exhibition_status"]
          country?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      favorites: {
        Row: {
          artwork_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          artwork_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          artwork_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_artwork_id_fkey"
            columns: ["artwork_id"]
            isOneToOne: false
            referencedRelation: "artworks"
            referencedColumns: ["id"]
          },
        ]
      }
      managed_artist_pickup_addresses: {
        Row: { managed_artist_id: string; name: string; company: string | null; phone: string; email: string | null; street1: string; street2: string | null; city: string; state: string | null; zip: string | null; country: string; updated_at: string }
        Insert: { managed_artist_id: string; name: string; company?: string | null; phone: string; email?: string | null; street1: string; street2?: string | null; city: string; state?: string | null; zip?: string | null; country: string; updated_at?: string }
        Update: { managed_artist_id?: string; name?: string; company?: string | null; phone?: string; email?: string | null; street1?: string; street2?: string | null; city?: string; state?: string | null; zip?: string | null; country?: string; updated_at?: string }
        Relationships: []
      }
      artist_pickup_addresses: {
        Row: { user_id: string; name: string; company: string | null; phone: string; email: string | null; street1: string; street2: string | null; city: string; state: string | null; zip: string | null; country: string; updated_at: string }
        Insert: { user_id: string; name: string; company?: string | null; phone: string; email?: string | null; street1: string; street2?: string | null; city: string; state?: string | null; zip?: string | null; country: string; updated_at?: string }
        Update: { user_id?: string; name?: string; company?: string | null; phone?: string; email?: string | null; street1?: string; street2?: string | null; city?: string; state?: string | null; zip?: string | null; country?: string; updated_at?: string }
        Relationships: []
      }
      site_settings: {
        Row: { id: boolean; show_prices: boolean; updated_at: string }
        Insert: { id?: boolean; show_prices?: boolean; updated_at?: string }
        Update: { id?: boolean; show_prices?: boolean; updated_at?: string }
        Relationships: []
      }
      exhibition_events: {
        Row: {
          id: string
          slug: string
          title: string
          menu_label: string
          jump_label: string
          city: string
          event_date: string
          created_at: string
        }
        Insert: {
          id?: string
          slug: string
          title: string
          menu_label: string
          jump_label: string
          city: string
          event_date: string
          created_at?: string
        }
        Update: {
          id?: string
          slug?: string
          title?: string
          menu_label?: string
          jump_label?: string
          city?: string
          event_date?: string
          created_at?: string
        }
        Relationships: []
      }
      exhibition_photos: {
        Row: {
          id: string
          event_id: string
          image_url: string
          thumb_url: string
          credit: string
          is_lead: boolean
          position: number
          created_at: string
        }
        Insert: {
          id?: string
          event_id: string
          image_url: string
          thumb_url: string
          credit: string
          is_lead?: boolean
          position?: number
          created_at?: string
        }
        Update: {
          id?: string
          event_id?: string
          image_url?: string
          thumb_url?: string
          credit?: string
          is_lead?: boolean
          position?: number
          created_at?: string
        }
        Relationships: []
      }
      available_works: {
        Row: {
          artwork_id: string
          is_listed: boolean
          detail_image_url: string | null
          event_ids: string[]
          purchase_mode: "purchase" | "request"
          shipping_note: string | null
          created_at: string
        }
        Insert: {
          artwork_id: string
          is_listed?: boolean
          detail_image_url?: string | null
          event_ids?: string[]
          purchase_mode?: "purchase" | "request"
          shipping_note?: string | null
          created_at?: string
        }
        Update: {
          artwork_id?: string
          is_listed?: boolean
          detail_image_url?: string | null
          event_ids?: string[]
          purchase_mode?: "purchase" | "request"
          shipping_note?: string | null
          created_at?: string
        }
        Relationships: []
      }
      press_items: {
        Row: {
          id: string
          title: string
          outlet: string
          kind: string
          url: string
          published_on: string | null
          summary: string | null
          image_url: string | null
          is_featured: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          title: string
          outlet: string
          kind?: string
          url: string
          published_on?: string | null
          summary?: string | null
          image_url?: string | null
          is_featured?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          title?: string
          outlet?: string
          kind?: string
          url?: string
          published_on?: string | null
          summary?: string | null
          image_url?: string | null
          is_featured?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      journal_posts: {
        Row: {
          translations: Json
          id: string
          title: string
          slug: string
          category: string
          excerpt: string | null
          content: string
          cover_image_url: string
          read_minutes: number | null
          country: string | null
          is_pinned: boolean
          quote_author: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          translations?: Json
          id?: string
          title: string
          slug: string
          category?: string
          excerpt?: string | null
          content?: string
          cover_image_url?: string
          read_minutes?: number | null
          country?: string | null
          is_pinned?: boolean
          quote_author?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          translations?: Json
          id?: string
          title?: string
          slug?: string
          category?: string
          excerpt?: string | null
          content?: string
          cover_image_url?: string
          read_minutes?: number | null
          country?: string | null
          is_pinned?: boolean
          quote_author?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          shipping_rate_id: string | null
          shipping_choice: string | null
          label_error: string | null
          shipping_paid_usd: number | null
          insurance_paid_usd: number | null
          tracking_status: string | null
          delivered_at: string | null
          easypost_shipment_id: string | null
          carrier: string | null
          service: string | null
          tracking_code: string | null
          tracking_url: string | null
          label_url: string | null
          shipping_cost_usd: number | null
          shipped_at: string | null
          artist_id: string
          artwork_id: string
          created_at: string
          id: string
          order_id: string
          price_usd: number
        }
        Insert: {
          shipping_rate_id?: string | null
          shipping_choice?: string | null
          label_error?: string | null
          shipping_paid_usd?: number | null
          insurance_paid_usd?: number | null
          tracking_status?: string | null
          delivered_at?: string | null
          easypost_shipment_id?: string | null
          carrier?: string | null
          service?: string | null
          tracking_code?: string | null
          tracking_url?: string | null
          label_url?: string | null
          shipping_cost_usd?: number | null
          shipped_at?: string | null
          artist_id: string
          artwork_id: string
          created_at?: string
          id?: string
          order_id: string
          price_usd: number
        }
        Update: {
          shipping_rate_id?: string | null
          shipping_choice?: string | null
          label_error?: string | null
          shipping_paid_usd?: number | null
          insurance_paid_usd?: number | null
          tracking_status?: string | null
          delivered_at?: string | null
          easypost_shipment_id?: string | null
          carrier?: string | null
          service?: string | null
          tracking_code?: string | null
          tracking_url?: string | null
          label_url?: string | null
          shipping_cost_usd?: number | null
          shipped_at?: string | null
          artist_id?: string
          artwork_id?: string
          created_at?: string
          id?: string
          order_id?: string
          price_usd?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_artwork_id_fkey"
            columns: ["artwork_id"]
            isOneToOne: false
            referencedRelation: "artworks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          shipping_usd: number
          insurance_usd: number
          buyer_id: string
          created_at: string
          id: string
          shipping_address: Json | null
          status: Database["public"]["Enums"]["order_status"]
          total_usd: number
          updated_at: string
        }
        Insert: {
          shipping_usd?: number
          insurance_usd?: number
          buyer_id: string
          created_at?: string
          id?: string
          shipping_address?: Json | null
          status?: Database["public"]["Enums"]["order_status"]
          total_usd?: number
          updated_at?: string
        }
        Update: {
          shipping_usd?: number
          insurance_usd?: number
          buyer_id?: string
          created_at?: string
          id?: string
          shipping_address?: Json | null
          status?: Database["public"]["Enums"]["order_status"]
          total_usd?: number
          updated_at?: string
        }
        Relationships: []
      }
      gallery_tracks: {
        Row: {
          id: string
          title: string
          country_slug: string | null
          audio_path: string
          duration_seconds: number | null
          position: number
          active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          title: string
          country_slug?: string | null
          audio_path: string
          duration_seconds?: number | null
          position?: number
          active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          title?: string
          country_slug?: string | null
          audio_path?: string
          duration_seconds?: number | null
          position?: number
          active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      site_heroes: {
        Row: {
          id: string
          page: string
          image_desktop: string
          image_mobile: string | null
          alt_text: string
          credit: string | null
          focal_point: string
          active: boolean
          translations: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          page: string
          image_desktop: string
          image_mobile?: string | null
          alt_text?: string
          credit?: string | null
          focal_point?: string
          active?: boolean
          translations?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          page?: string
          image_desktop?: string
          image_mobile?: string | null
          alt_text?: string
          credit?: string | null
          focal_point?: string
          active?: boolean
          translations?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      site_stats: {
        Row: { key: string; value: number; updated_at: string }
        Insert: { key: string; value?: number; updated_at?: string }
        Update: { key?: string; value?: number; updated_at?: string }
        Relationships: []
      }
      page_blocks: {
        Row: {
          translations: Json
          id: string
          page: string
          block_key: string
          value: string
          alt_text: string | null
          updated_at: string
        }
        Insert: {
          translations?: Json
          id?: string
          page: string
          block_key: string
          value?: string
          alt_text?: string | null
          updated_at?: string
        }
        Update: {
          translations?: Json
          id?: string
          page?: string
          block_key?: string
          value?: string
          alt_text?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          translations: Json
          avatar_url: string | null
          bio: string | null
          country: string | null
          created_at: string
          display_name: string
          id: string
          updated_at: string
        }
        Insert: {
          translations?: Json
          avatar_url?: string | null
          bio?: string | null
          country?: string | null
          created_at?: string
          display_name?: string
          id: string
          updated_at?: string
        }
        Update: {
          translations?: Json
          avatar_url?: string | null
          bio?: string | null
          country?: string | null
          created_at?: string
          display_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      managed_artists: {
        Row: {
          translations: Json
          id: string
          slug: string
          display_name: string
          bio: string | null
          intro: string | null
          video_url: string | null
          country: string
          city: string | null
          technique: string | null
          avatar_url: string | null
          managed_by: string
          created_at: string
          updated_at: string
        }
        Insert: {
          translations?: Json
          id?: string
          slug: string
          display_name: string
          bio?: string | null
          intro?: string | null
          video_url?: string | null
          country: string
          city?: string | null
          technique?: string | null
          avatar_url?: string | null
          managed_by: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          translations?: Json
          id?: string
          slug?: string
          display_name?: string
          bio?: string | null
          intro?: string | null
          video_url?: string | null
          country?: string
          city?: string | null
          technique?: string | null
          avatar_url?: string | null
          managed_by?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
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
      followed_artists: {
        Row: {
          id: string
          user_id: string
          artist_slug: string
          artist_name: string
          artist_image: string | null
          technique: string | null
          country_name: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          artist_slug: string
          artist_name: string
          artist_image?: string | null
          technique?: string | null
          country_name?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          artist_slug?: string
          artist_name?: string
          artist_image?: string | null
          technique?: string | null
          country_name?: string | null
          created_at?: string
        }
        Relationships: []
      }
      saved_artworks: {
        Row: {
          id: string
          user_id: string
          artwork_slug: string
          artwork_title: string
          artist_name: string | null
          artwork_image: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          artwork_slug: string
          artwork_title: string
          artist_name?: string | null
          artwork_image?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          artwork_slug?: string
          artwork_title?: string
          artist_name?: string | null
          artwork_image?: string | null
          created_at?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          id: string
          artwork_slug: string
          user_id: string | null
          author_name: string
          rating: number
          comment: string | null
          created_at: string
        }
        Insert: {
          id?: string
          artwork_slug: string
          user_id?: string | null
          author_name: string
          rating: number
          comment?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          artwork_slug?: string
          user_id?: string | null
          author_name?: string
          rating?: number
          comment?: string | null
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      published_artworks: {
        Row: {
          id: string
          slug: string
          title: string
          medium: string | null
          year: number | null
          country: string | null
          description: string | null
          dimensions: string | null
          image_url: string
          thumb_base: string | null
          artist_id: string
          managed_artist_id: string | null
          translations: Json
          created_at: string
          effective_country: string | null
          artist_slug: string
          artist_display_name: string | null
          ma_slug: string | null
          ma_display_name: string | null
          ma_bio: string | null
          ma_country: string | null
          ma_city: string | null
          ma_technique: string | null
          ma_avatar_url: string | null
          ma_translations: Json | null
          p_display_name: string | null
          p_bio: string | null
          p_country: string | null
          p_avatar_url: string | null
          p_translations: Json | null
        }
        Relationships: []
      }
    }
    Functions: {
      analytics_report: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      analytics_prune: {
        Args: Record<string, never>
        Returns: undefined
      }
      public_collection_prices_from: {
        Args: { p_slugs: string[] }
        Returns: { slug: string; price_from: number }[]
      }
      public_artwork_prices: {
        Args: { p_slugs: string[] }
        Returns: { slug: string; price_usd: number }[]
      }
      artwork_private_fields: {
        Args: { p_ids?: string[] | null; p_originality?: string[] | null }
        Returns: {
          id: string
          price_usd: number
          originality_status: string
          originality_score: number | null
          originality_report: Json | null
          originality_checked_at: string | null
          image_phash: string | null
        }[]
      }
      record_site_visit: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      published_artwork_country_counts: {
        Args: Record<PropertyKey, never>
        Returns: { country: string | null; works: number }[]
      }
      published_country_rooms: {
        Args: Record<PropertyKey, never>
        Returns: { country: string | null; works: number; covers: string[] | null }[]
      }
      published_artist_summaries: {
        Args: Record<PropertyKey, never>
        Returns: { newest: Json; works: number; mediums: string[] | null }[]
      }
      similar_artworks_by_phash: {
        Args: { target: string; max_distance: number; exclude_id?: string | null }
        Returns: { id: string; title: string; slug: string; image_url: string; distance: number }[]
      }
      get_top_requested_artwork_slugs: {
        Args: { limit_count?: number }
        Returns: {
          artwork_slug: string
          request_count: number
        }[]
      }
      get_quote_by_token: {
        Args: { p_token: string }
        Returns: {
          id: string
          artwork_slug: string
          artwork_title: string
          artist_name: string | null
          name: string
          quoted_price: number | null
          status: Database["public"]["Enums"]["enquiry_status"]
          quote_token_expires_at: string | null
        }[]
      }
      get_my_primary_role: {
        Args: never
        Returns: Database["public"]["Enums"]["app_role"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      set_my_role: {
        Args: {
          p_role: Database["public"]["Enums"]["app_role"]
        }
        Returns: void
      }
    }
    Enums: {
      app_role: "admin" | "artist" | "client"
      artwork_status: "draft" | "pending_review" | "blocked" | "published" | "sold" | "archived"
      originality_status: "unchecked" | "clear" | "review" | "blocked"
      enquiry_status: "new" | "contacted" | "quoted" | "closed"
      exhibition_status: "upcoming" | "current" | "past"
      order_status: "pending" | "paid" | "shipped" | "delivered" | "completed" | "cancelled"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["admin", "artist", "client"],
      artwork_status: ["draft", "pending_review", "blocked", "published", "sold", "archived"],
      originality_status: ["unchecked", "clear", "review", "blocked"],
      enquiry_status: ["new", "contacted", "quoted", "closed"],
      order_status: ["pending", "paid", "shipped", "delivered", "completed", "cancelled"],
    },
  },
} as const
