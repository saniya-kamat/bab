export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      booking_events: {
        Row: {
          actor_id: string | null;
          booking_id: string;
          created_at: string;
          from_status: Database["public"]["Enums"]["booking_status"] | null;
          id: number;
          note: string | null;
          to_status: Database["public"]["Enums"]["booking_status"];
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          booking_id: string;
          created_at?: string;
          from_status?: Database["public"]["Enums"]["booking_status"] | null;
          id?: never;
          note?: string | null;
          to_status: Database["public"]["Enums"]["booking_status"];
        };
        Update: {
          actor_id?: string | null;
          booking_id?: string;
          created_at?: string;
          from_status?: Database["public"]["Enums"]["booking_status"] | null;
          id?: never;
          note?: string | null;
          to_status?: Database["public"]["Enums"]["booking_status"];
        };
        Relationships: [
          {
            foreignKeyName: "booking_events_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      bookings: {
        Row: {
          created_at: string;
          ends_at: string;
          expected_count: number | null;
          id: string;
          recurrence_id: string | null;
          requester_id: string | null;
          room_id: string;
          source: Database["public"]["Enums"]["booking_source"];
          source_id: string | null;
          starts_at: string;
          status: Database["public"]["Enums"]["booking_status"];
          title: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ends_at: string;
          expected_count?: number | null;
          id?: string;
          recurrence_id?: string | null;
          requester_id?: string | null;
          room_id: string;
          source?: Database["public"]["Enums"]["booking_source"];
          source_id?: string | null;
          starts_at: string;
          status?: Database["public"]["Enums"]["booking_status"];
          title?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          ends_at?: string;
          expected_count?: number | null;
          id?: string;
          recurrence_id?: string | null;
          requester_id?: string | null;
          room_id?: string;
          source?: Database["public"]["Enums"]["booking_source"];
          source_id?: string | null;
          starts_at?: string;
          status?: Database["public"]["Enums"]["booking_status"];
          title?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bookings_requester_id_fkey";
            columns: ["requester_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
        ];
      };
      buildings: {
        Row: {
          campus_area: string | null;
          id: string;
          lat: number | null;
          lng: number | null;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          campus_area?: string | null;
          id?: string;
          lat?: number | null;
          lng?: number | null;
          name: string;
        };
        Update: {
          campus_area?: string | null;
          id?: string;
          lat?: number | null;
          lng?: number | null;
          name?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          role: Database["public"]["Enums"]["user_role"];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          full_name?: string;
          id: string;
          role?: Database["public"]["Enums"]["user_role"];
        };
        Update: {
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          role?: Database["public"]["Enums"]["user_role"];
        };
        Relationships: [];
      };
      room_approvers: {
        Row: {
          room_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          room_id: string;
          user_id: string;
        };
        Update: {
          room_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "room_approvers_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "room_approvers_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      rooms: {
        Row: {
          accessible: boolean;
          allowed_roles: Database["public"]["Enums"]["user_role"][];
          approval_policy: Database["public"]["Enums"]["approval_policy"];
          booking_system: Database["public"]["Enums"]["booking_system"];
          building_id: string;
          capacity: number | null;
          equipment: string[];
          formal_name: string | null;
          id: string;
          name: string;
          official_booking_url: string | null;
          on_kass_live: boolean;
          r25_space_id: number | null;
        };
        ComputedFields: never;
        Insert: {
          accessible?: boolean;
          allowed_roles?: Database["public"]["Enums"]["user_role"][];
          approval_policy?: Database["public"]["Enums"]["approval_policy"];
          booking_system?: Database["public"]["Enums"]["booking_system"];
          building_id: string;
          capacity?: number | null;
          equipment?: string[];
          formal_name?: string | null;
          id?: string;
          name: string;
          official_booking_url?: string | null;
          on_kass_live?: boolean;
          r25_space_id?: number | null;
        };
        Update: {
          accessible?: boolean;
          allowed_roles?: Database["public"]["Enums"]["user_role"][];
          approval_policy?: Database["public"]["Enums"]["approval_policy"];
          booking_system?: Database["public"]["Enums"]["booking_system"];
          building_id?: string;
          capacity?: number | null;
          equipment?: string[];
          formal_name?: string | null;
          id?: string;
          name?: string;
          official_booking_url?: string | null;
          on_kass_live?: boolean;
          r25_space_id?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "rooms_building_id_fkey";
            columns: ["building_id"];
            isOneToOne: false;
            referencedRelation: "buildings";
            referencedColumns: ["id"];
          },
        ];
      };
      saved_rooms: {
        Row: {
          created_at: string;
          room_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          room_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          room_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "saved_rooms_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "saved_rooms_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      room_busy_blocks: {
        Row: {
          ends_at: string;
          room_id: string;
          starts_at: string;
          status: Database["public"]["Enums"]["booking_status"];
        };
        ComputedFields: never;
        Insert: {
          ends_at?: string | null;
          room_id?: string | null;
          starts_at?: string | null;
          status?: Database["public"]["Enums"]["booking_status"] | null;
        };
        Update: {
          ends_at?: string | null;
          room_id?: string | null;
          starts_at?: string | null;
          status?: Database["public"]["Enums"]["booking_status"] | null;
        };
        Relationships: [
          {
            foreignKeyName: "bookings_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      approver_queue: {
        Args: Record<PropertyKey, never>;
        Returns: {
          booking_id: string;
          ends_at: string;
          expected_count: number;
          requested_at: string;
          requester_email: string;
          requester_name: string;
          room_id: string;
          room_name: string;
          starts_at: string;
          title: string;
        }[];
      };
      cancel_booking: {
        Args: { p_booking_id: string };
        Returns: {
          created_at: string;
          ends_at: string;
          expected_count: number | null;
          id: string;
          recurrence_id: string | null;
          requester_id: string | null;
          room_id: string;
          source: Database["public"]["Enums"]["booking_source"];
          source_id: string | null;
          starts_at: string;
          status: Database["public"]["Enums"]["booking_status"];
          title: string | null;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      cobooking_pairs: {
        Args: { p_room?: string };
        Returns: {
          other_room_id: string;
          room_id: string;
          user_count: number;
        }[];
      };
      decide_booking: {
        Args: { p_approve: boolean; p_booking_id: string; p_note?: string };
        Returns: {
          created_at: string;
          ends_at: string;
          expected_count: number | null;
          id: string;
          recurrence_id: string | null;
          requester_id: string | null;
          room_id: string;
          source: Database["public"]["Enums"]["booking_source"];
          source_id: string | null;
          starts_at: string;
          status: Database["public"]["Enums"]["booking_status"];
          title: string | null;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_room_approver: { Args: { p_room: string }; Returns: boolean };
      request_booking: {
        Args: {
          p_ends: string;
          p_expected?: number;
          p_room_id: string;
          p_starts: string;
          p_title?: string;
        };
        Returns: {
          created_at: string;
          ends_at: string;
          expected_count: number | null;
          id: string;
          recurrence_id: string | null;
          requester_id: string | null;
          room_id: string;
          source: Database["public"]["Enums"]["booking_source"];
          source_id: string | null;
          starts_at: string;
          status: Database["public"]["Enums"]["booking_status"];
          title: string | null;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      search_rooms: {
        Args: {
          p_accessible?: boolean;
          p_building_id?: string;
          p_end?: string;
          p_equipment?: string[];
          p_min_capacity?: number;
          p_start?: string;
        };
        Returns: {
          accessible: boolean;
          allowed_roles: Database["public"]["Enums"]["user_role"][];
          approval_policy: Database["public"]["Enums"]["approval_policy"];
          booking_system: Database["public"]["Enums"]["booking_system"];
          building_id: string;
          capacity: number | null;
          equipment: string[];
          formal_name: string | null;
          id: string;
          name: string;
          official_booking_url: string | null;
          on_kass_live: boolean;
          r25_space_id: number | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "rooms";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
    };
    Enums: {
      approval_policy: "auto_approve" | "single_approver";
      booking_source: "kass" | "r25" | "gcal";
      booking_status: "pending" | "approved" | "rejected" | "cancelled";
      booking_system: "25live" | "gcal" | "form" | "other";
      user_role: "student" | "org_leader" | "faculty_staff" | "admin";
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
  public: {
    Enums: {
      approval_policy: ["auto_approve", "single_approver"],
      booking_source: ["kass", "r25", "gcal"],
      booking_status: ["pending", "approved", "rejected", "cancelled"],
      booking_system: ["25live", "gcal", "form", "other"],
      user_role: ["student", "org_leader", "faculty_staff", "admin"],
    },
  },
} as const;
