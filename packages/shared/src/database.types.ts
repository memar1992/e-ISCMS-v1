export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      assessment_results: {
        Row: {
          assessed_at: string
          assessment_id: string
          attained: number
          behavior_context: Json
          comparison: string | null
          competency_id: string
          corrects_id: string | null
          cps: number
          created_at: string
          decision: Database["public"]["Enums"]["decision"]
          gain_note: string | null
          gap: number
          id: string
          improvement: number | null
          instrument_snapshot: Json
          mastered: boolean
          maximum: number
          normalized_gain: number | null
          pretest_id: string | null
          remarks: string | null
          rule_version_id: string
          section_id: string
          student_id: string
          superseded_at: string | null
          teacher_id: string
        }
        Insert: {
          assessed_at: string
          assessment_id: string
          attained: number
          behavior_context: Json
          comparison?: string | null
          competency_id: string
          corrects_id?: string | null
          cps: number
          created_at?: string
          decision: Database["public"]["Enums"]["decision"]
          gain_note?: string | null
          gap: number
          id?: string
          improvement?: number | null
          instrument_snapshot: Json
          mastered: boolean
          maximum: number
          normalized_gain?: number | null
          pretest_id?: string | null
          remarks?: string | null
          rule_version_id: string
          section_id: string
          student_id: string
          superseded_at?: string | null
          teacher_id: string
        }
        Update: {
          assessed_at?: string
          assessment_id?: string
          attained?: number
          behavior_context?: Json
          comparison?: string | null
          competency_id?: string
          corrects_id?: string | null
          cps?: number
          created_at?: string
          decision?: Database["public"]["Enums"]["decision"]
          gain_note?: string | null
          gap?: number
          id?: string
          improvement?: number | null
          instrument_snapshot?: Json
          mastered?: boolean
          maximum?: number
          normalized_gain?: number | null
          pretest_id?: string | null
          remarks?: string | null
          rule_version_id?: string
          section_id?: string
          student_id?: string
          superseded_at?: string | null
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_results_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_competency_id_fkey"
            columns: ["competency_id"]
            isOneToOne: false
            referencedRelation: "competencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_corrects_id_fkey"
            columns: ["corrects_id"]
            isOneToOne: true
            referencedRelation: "assessment_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_corrects_id_fkey"
            columns: ["corrects_id"]
            isOneToOne: true
            referencedRelation: "intervention_directory"
            referencedColumns: ["reassessment_id"]
          },
          {
            foreignKeyName: "assessment_results_corrects_id_fkey"
            columns: ["corrects_id"]
            isOneToOne: true
            referencedRelation: "intervention_directory"
            referencedColumns: ["result_id"]
          },
          {
            foreignKeyName: "assessment_results_corrects_id_fkey"
            columns: ["corrects_id"]
            isOneToOne: true
            referencedRelation: "recommendation_directory"
            referencedColumns: ["result_id"]
          },
          {
            foreignKeyName: "assessment_results_corrects_id_fkey"
            columns: ["corrects_id"]
            isOneToOne: true
            referencedRelation: "result_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_pretest_id_fkey"
            columns: ["pretest_id"]
            isOneToOne: false
            referencedRelation: "assessment_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_pretest_id_fkey"
            columns: ["pretest_id"]
            isOneToOne: false
            referencedRelation: "intervention_directory"
            referencedColumns: ["reassessment_id"]
          },
          {
            foreignKeyName: "assessment_results_pretest_id_fkey"
            columns: ["pretest_id"]
            isOneToOne: false
            referencedRelation: "intervention_directory"
            referencedColumns: ["result_id"]
          },
          {
            foreignKeyName: "assessment_results_pretest_id_fkey"
            columns: ["pretest_id"]
            isOneToOne: false
            referencedRelation: "recommendation_directory"
            referencedColumns: ["result_id"]
          },
          {
            foreignKeyName: "assessment_results_pretest_id_fkey"
            columns: ["pretest_id"]
            isOneToOne: false
            referencedRelation: "result_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_rule_version_id_fkey"
            columns: ["rule_version_id"]
            isOneToOne: false
            referencedRelation: "rule_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      assessments: {
        Row: {
          active: boolean
          code: string
          comparability_group: string | null
          competency_id: string
          id: string
          kind: Database["public"]["Enums"]["assessment_kind"]
          source: Json | null
          title: string
          validation: Database["public"]["Enums"]["validation_state"]
          validation_reference: string | null
        }
        Insert: {
          active?: boolean
          code: string
          comparability_group?: string | null
          competency_id: string
          id?: string
          kind: Database["public"]["Enums"]["assessment_kind"]
          source?: Json | null
          title: string
          validation?: Database["public"]["Enums"]["validation_state"]
          validation_reference?: string | null
        }
        Update: {
          active?: boolean
          code?: string
          comparability_group?: string | null
          competency_id?: string
          id?: string
          kind?: Database["public"]["Enums"]["assessment_kind"]
          source?: Json | null
          title?: string
          validation?: Database["public"]["Enums"]["validation_state"]
          validation_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assessments_competency_id_fkey"
            columns: ["competency_id"]
            isOneToOne: false
            referencedRelation: "competencies"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          actor_id: string
          created_at: string
          details: Json
          event: string
          id: string
          target_id: string | null
        }
        Insert: {
          actor_id: string
          created_at?: string
          details?: Json
          event: string
          id?: string
          target_id?: string | null
        }
        Update: {
          actor_id?: string
          created_at?: string
          details?: Json
          event?: string
          id?: string
          target_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      behavioral_indicators: {
        Row: {
          active: boolean
          code: string
          definition: string
          id: string
          name: string
          source: Json | null
          validation: Database["public"]["Enums"]["validation_state"]
          validation_reference: string | null
        }
        Insert: {
          active?: boolean
          code: string
          definition: string
          id?: string
          name: string
          source?: Json | null
          validation?: Database["public"]["Enums"]["validation_state"]
          validation_reference?: string | null
        }
        Update: {
          active?: boolean
          code?: string
          definition?: string
          id?: string
          name?: string
          source?: Json | null
          validation?: Database["public"]["Enums"]["validation_state"]
          validation_reference?: string | null
        }
        Relationships: []
      }
      behavioral_observations: {
        Row: {
          created_at: string
          id: string
          indicator_id: string
          observed_at: string
          remarks: string | null
          section_id: string
          student_id: string
          subject_id: string
          teacher_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          indicator_id: string
          observed_at: string
          remarks?: string | null
          section_id: string
          student_id: string
          subject_id: string
          teacher_id: string
        }
        Update: {
          created_at?: string
          id?: string
          indicator_id?: string
          observed_at?: string
          remarks?: string | null
          section_id?: string
          student_id?: string
          subject_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "behavioral_observations_indicator_id_fkey"
            columns: ["indicator_id"]
            isOneToOne: false
            referencedRelation: "behavioral_indicators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavioral_observations_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavioral_observations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavioral_observations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavioral_observations_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavioral_observations_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      competencies: {
        Row: {
          active: boolean
          code: string
          description: string
          id: string
          name: string
          subject_id: string
        }
        Insert: {
          active?: boolean
          code: string
          description?: string
          id?: string
          name: string
          subject_id: string
        }
        Update: {
          active?: boolean
          code?: string
          description?: string
          id?: string
          name?: string
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "competencies_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      interventions: {
        Row: {
          closed_at: string | null
          completed_at: string | null
          created_at: string
          gap_id: string
          handoff_section_id: string | null
          id: string
          item_id: string | null
          notes: string | null
          selected_at: string | null
          session_id: string
          started_at: string | null
          status: Database["public"]["Enums"]["intervention_status"]
          teacher_id: string | null
          timeliness_hours: number | null
        }
        Insert: {
          closed_at?: string | null
          completed_at?: string | null
          created_at?: string
          gap_id: string
          handoff_section_id?: string | null
          id?: string
          item_id?: string | null
          notes?: string | null
          selected_at?: string | null
          session_id: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["intervention_status"]
          teacher_id?: string | null
          timeliness_hours?: number | null
        }
        Update: {
          closed_at?: string | null
          completed_at?: string | null
          created_at?: string
          gap_id?: string
          handoff_section_id?: string | null
          id?: string
          item_id?: string | null
          notes?: string | null
          selected_at?: string | null
          session_id?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["intervention_status"]
          teacher_id?: string | null
          timeliness_hours?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "interventions_gap_id_fkey"
            columns: ["gap_id"]
            isOneToOne: true
            referencedRelation: "learning_gap_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_gap_id_fkey"
            columns: ["gap_id"]
            isOneToOne: true
            referencedRelation: "result_directory"
            referencedColumns: ["gap_id"]
          },
          {
            foreignKeyName: "interventions_handoff_section_id_fkey"
            columns: ["handoff_section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "recommendation_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "recommendation_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "recommendation_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_gap_records: {
        Row: {
          id: string
          identified_at: string
          result_id: string
        }
        Insert: {
          id?: string
          identified_at?: string
          result_id: string
        }
        Update: {
          id?: string
          identified_at?: string
          result_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_gap_records_result_id_fkey"
            columns: ["result_id"]
            isOneToOne: true
            referencedRelation: "assessment_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_gap_records_result_id_fkey"
            columns: ["result_id"]
            isOneToOne: true
            referencedRelation: "intervention_directory"
            referencedColumns: ["reassessment_id"]
          },
          {
            foreignKeyName: "learning_gap_records_result_id_fkey"
            columns: ["result_id"]
            isOneToOne: true
            referencedRelation: "intervention_directory"
            referencedColumns: ["result_id"]
          },
          {
            foreignKeyName: "learning_gap_records_result_id_fkey"
            columns: ["result_id"]
            isOneToOne: true
            referencedRelation: "recommendation_directory"
            referencedColumns: ["result_id"]
          },
          {
            foreignKeyName: "learning_gap_records_result_id_fkey"
            columns: ["result_id"]
            isOneToOne: true
            referencedRelation: "result_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          created_at: string
          email: string
          id: string
          name: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Insert: {
          active?: boolean
          created_at?: string
          email: string
          id: string
          name: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string
          id?: string
          name?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      reassessment_links: {
        Row: {
          intervention_id: string
          result_id: string
        }
        Insert: {
          intervention_id: string
          result_id: string
        }
        Update: {
          intervention_id?: string
          result_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reassessment_links_intervention_id_fkey"
            columns: ["intervention_id"]
            isOneToOne: false
            referencedRelation: "intervention_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reassessment_links_intervention_id_fkey"
            columns: ["intervention_id"]
            isOneToOne: false
            referencedRelation: "interventions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reassessment_links_intervention_id_fkey"
            columns: ["intervention_id"]
            isOneToOne: false
            referencedRelation: "result_directory"
            referencedColumns: ["intervention_id"]
          },
          {
            foreignKeyName: "reassessment_links_result_id_fkey"
            columns: ["result_id"]
            isOneToOne: true
            referencedRelation: "assessment_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reassessment_links_result_id_fkey"
            columns: ["result_id"]
            isOneToOne: true
            referencedRelation: "intervention_directory"
            referencedColumns: ["reassessment_id"]
          },
          {
            foreignKeyName: "reassessment_links_result_id_fkey"
            columns: ["result_id"]
            isOneToOne: true
            referencedRelation: "intervention_directory"
            referencedColumns: ["result_id"]
          },
          {
            foreignKeyName: "reassessment_links_result_id_fkey"
            columns: ["result_id"]
            isOneToOne: true
            referencedRelation: "recommendation_directory"
            referencedColumns: ["result_id"]
          },
          {
            foreignKeyName: "reassessment_links_result_id_fkey"
            columns: ["result_id"]
            isOneToOne: true
            referencedRelation: "result_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendation_items: {
        Row: {
          activity_id: string
          activity_snapshot: Json
          alignment: number
          behavior: number | null
          difficulty: number
          explanation: string
          id: string
          rank: number
          session_id: string
          total: number | null
        }
        Insert: {
          activity_id: string
          activity_snapshot: Json
          alignment: number
          behavior?: number | null
          difficulty: number
          explanation: string
          id?: string
          rank: number
          session_id: string
          total?: number | null
        }
        Update: {
          activity_id?: string
          activity_snapshot?: Json
          alignment?: number
          behavior?: number | null
          difficulty?: number
          explanation?: string
          id?: string
          rank?: number
          session_id?: string
          total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "recommendation_items_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "remedial_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendation_items_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "recommendation_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendation_sessions: {
        Row: {
          candidates: Json
          created_at: string
          gap_id: string
          id: string
          observations: Json
          rule_snapshot: Json
          shortage: number
        }
        Insert: {
          candidates: Json
          created_at?: string
          gap_id: string
          id?: string
          observations: Json
          rule_snapshot: Json
          shortage: number
        }
        Update: {
          candidates?: Json
          created_at?: string
          gap_id?: string
          id?: string
          observations?: Json
          rule_snapshot?: Json
          shortage?: number
        }
        Relationships: [
          {
            foreignKeyName: "recommendation_sessions_gap_id_fkey"
            columns: ["gap_id"]
            isOneToOne: false
            referencedRelation: "learning_gap_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendation_sessions_gap_id_fkey"
            columns: ["gap_id"]
            isOneToOne: false
            referencedRelation: "result_directory"
            referencedColumns: ["gap_id"]
          },
        ]
      }
      remedial_activities: {
        Row: {
          active: boolean
          description: string
          difficulty: string
          duration_minutes: number
          id: string
          instructions: string
          materials: string
          objectives: string
          title: string
          validation: Database["public"]["Enums"]["validation_state"]
          validation_reference: string | null
        }
        Insert: {
          active?: boolean
          description: string
          difficulty: string
          duration_minutes: number
          id?: string
          instructions: string
          materials: string
          objectives: string
          title: string
          validation?: Database["public"]["Enums"]["validation_state"]
          validation_reference?: string | null
        }
        Update: {
          active?: boolean
          description?: string
          difficulty?: string
          duration_minutes?: number
          id?: string
          instructions?: string
          materials?: string
          objectives?: string
          title?: string
          validation?: Database["public"]["Enums"]["validation_state"]
          validation_reference?: string | null
        }
        Relationships: []
      }
      remedial_activity_behavioral_rules: {
        Row: {
          activity_id: string
          eligible: boolean
          indicator_id: string
          suitability: number
        }
        Insert: {
          activity_id: string
          eligible: boolean
          indicator_id: string
          suitability: number
        }
        Update: {
          activity_id?: string
          eligible?: boolean
          indicator_id?: string
          suitability?: number
        }
        Relationships: [
          {
            foreignKeyName: "remedial_activity_behavioral_rules_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "remedial_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "remedial_activity_behavioral_rules_indicator_id_fkey"
            columns: ["indicator_id"]
            isOneToOne: false
            referencedRelation: "behavioral_indicators"
            referencedColumns: ["id"]
          },
        ]
      }
      remedial_activity_competencies: {
        Row: {
          activity_id: string
          alignment: number
          competency_id: string
        }
        Insert: {
          activity_id: string
          alignment: number
          competency_id: string
        }
        Update: {
          activity_id?: string
          alignment?: number
          competency_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "remedial_activity_competencies_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "remedial_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "remedial_activity_competencies_competency_id_fkey"
            columns: ["competency_id"]
            isOneToOne: false
            referencedRelation: "competencies"
            referencedColumns: ["id"]
          },
        ]
      }
      rule_versions: {
        Row: {
          alignment_rubric: string
          behavior_rubric: string
          competency_id: string
          created_at: string
          difficulty_max: number | null
          difficulty_targets: Json | null
          id: string
          label: string
          lookback_days: number | null
          normalize_different_maxima: boolean
          published_by: string
          require_behavior_match: boolean
          source: Json | null
          threshold: number | null
          unmatched_behavior_score: number | null
          validation: Database["public"]["Enums"]["validation_state"]
          validation_reference: string | null
          version: number
        }
        Insert: {
          alignment_rubric: string
          behavior_rubric: string
          competency_id: string
          created_at?: string
          difficulty_max?: number | null
          difficulty_targets?: Json | null
          id?: string
          label: string
          lookback_days?: number | null
          normalize_different_maxima: boolean
          published_by: string
          require_behavior_match: boolean
          source?: Json | null
          threshold?: number | null
          unmatched_behavior_score?: number | null
          validation: Database["public"]["Enums"]["validation_state"]
          validation_reference?: string | null
          version: number
        }
        Update: {
          alignment_rubric?: string
          behavior_rubric?: string
          competency_id?: string
          created_at?: string
          difficulty_max?: number | null
          difficulty_targets?: Json | null
          id?: string
          label?: string
          lookback_days?: number | null
          normalize_different_maxima?: boolean
          published_by?: string
          require_behavior_match?: boolean
          source?: Json | null
          threshold?: number | null
          unmatched_behavior_score?: number | null
          validation?: Database["public"]["Enums"]["validation_state"]
          validation_reference?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "rule_versions_competency_id_fkey"
            columns: ["competency_id"]
            isOneToOne: false
            referencedRelation: "competencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rule_versions_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      school_logo: {
        Row: {
          data_url: string
          id: boolean
        }
        Insert: {
          data_url: string
          id?: boolean
        }
        Update: {
          data_url?: string
          id?: boolean
        }
        Relationships: []
      }
      sections: {
        Row: {
          academic_year: string
          active: boolean
          grade_level: number
          id: string
          name: string
        }
        Insert: {
          academic_year: string
          active?: boolean
          grade_level: number
          id?: string
          name: string
        }
        Update: {
          academic_year?: string
          active?: boolean
          grade_level?: number
          id?: string
          name?: string
        }
        Relationships: []
      }
      student_enrollments: {
        Row: {
          ended_at: string | null
          id: string
          section_id: string
          started_at: string
          student_id: string
        }
        Insert: {
          ended_at?: string | null
          id?: string
          section_id: string
          started_at: string
          student_id: string
        }
        Update: {
          ended_at?: string | null
          id?: string
          section_id?: string
          started_at?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_enrollments_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          active: boolean
          created_at: string
          id: string
          identifier: string
          name: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          identifier: string
          name: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          identifier?: string
          name?: string
        }
        Relationships: []
      }
      subjects: {
        Row: {
          active: boolean
          code: string
          general_mathematics: boolean
          id: string
          name: string
        }
        Insert: {
          active?: boolean
          code: string
          general_mathematics?: boolean
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          code?: string
          general_mathematics?: boolean
          id?: string
          name?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          demo: boolean
          id: boolean
          school_name: string
          timezone: string
        }
        Insert: {
          demo?: boolean
          id?: boolean
          school_name?: string
          timezone?: string
        }
        Update: {
          demo?: boolean
          id?: boolean
          school_name?: string
          timezone?: string
        }
        Relationships: []
      }
      teacher_assignments: {
        Row: {
          active: boolean
          id: string
          section_id: string
          subject_id: string
          teacher_id: string
        }
        Insert: {
          active?: boolean
          id?: string
          section_id: string
          subject_id: string
          teacher_id: string
        }
        Update: {
          active?: boolean
          id?: string
          section_id?: string
          subject_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_assignments_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_assignments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_assignments_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      intervention_directory: {
        Row: {
          activity_title: string | null
          closed_at: string | null
          competency_id: string | null
          competency_name: string | null
          completed_at: string | null
          cps: number | null
          created_at: string | null
          gap: number | null
          gap_id: string | null
          handoff_section_id: string | null
          id: string | null
          identified_at: string | null
          item_id: string | null
          notes: string | null
          reassessment_id: string | null
          result_id: string | null
          section_id: string | null
          section_name: string | null
          selected_at: string | null
          session_id: string | null
          shortage: number | null
          started_at: string | null
          status: Database["public"]["Enums"]["intervention_status"] | null
          student_id: string | null
          student_identifier: string | null
          student_name: string | null
          teacher_id: string | null
          threshold: number | null
          timeliness_hours: number | null
        }
        Relationships: [
          {
            foreignKeyName: "assessment_results_competency_id_fkey"
            columns: ["competency_id"]
            isOneToOne: false
            referencedRelation: "competencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_gap_id_fkey"
            columns: ["gap_id"]
            isOneToOne: true
            referencedRelation: "learning_gap_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_gap_id_fkey"
            columns: ["gap_id"]
            isOneToOne: true
            referencedRelation: "result_directory"
            referencedColumns: ["gap_id"]
          },
          {
            foreignKeyName: "interventions_handoff_section_id_fkey"
            columns: ["handoff_section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "recommendation_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "recommendation_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "recommendation_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      observation_directory: {
        Row: {
          created_at: string | null
          id: string | null
          indicator_id: string | null
          indicator_name: string | null
          observed_at: string | null
          remarks: string | null
          section_id: string | null
          section_name: string | null
          student_id: string | null
          student_identifier: string | null
          student_name: string | null
          subject_id: string | null
          subject_name: string | null
          teacher_id: string | null
          teacher_name: string | null
        }
        Relationships: [
          {
            foreignKeyName: "behavioral_observations_indicator_id_fkey"
            columns: ["indicator_id"]
            isOneToOne: false
            referencedRelation: "behavioral_indicators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavioral_observations_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavioral_observations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavioral_observations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavioral_observations_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavioral_observations_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendation_directory: {
        Row: {
          activity_id: string | null
          activity_snapshot: Json | null
          activity_title: string | null
          alignment: number | null
          assessed_at: string | null
          behavior: number | null
          competency_id: string | null
          competency_name: string | null
          created_at: string | null
          difficulty: number | null
          explanation: string | null
          id: string | null
          rank: number | null
          result_id: string | null
          section_id: string | null
          section_name: string | null
          session_id: string | null
          shortage: number | null
          student_id: string | null
          student_identifier: string | null
          student_name: string | null
          total: number | null
          version: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assessment_results_competency_id_fkey"
            columns: ["competency_id"]
            isOneToOne: false
            referencedRelation: "competencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendation_items_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "remedial_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendation_items_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "recommendation_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      result_directory: {
        Row: {
          assessed_at: string | null
          assessment_code: string | null
          assessment_id: string | null
          assessment_title: string | null
          attained: number | null
          behavior_context: Json | null
          comparison: string | null
          comparison_current: boolean | null
          competency_id: string | null
          competency_name: string | null
          corrects_id: string | null
          cps: number | null
          created_at: string | null
          decision: Database["public"]["Enums"]["decision"] | null
          gain_note: string | null
          gap: number | null
          gap_id: string | null
          gap_reduction: number | null
          id: string | null
          identified_at: string | null
          improvement: number | null
          instrument_snapshot: Json | null
          intervention_id: string | null
          kind: string | null
          mastered: boolean | null
          maximum: number | null
          normalized_gain: number | null
          pretest_attained: number | null
          pretest_cps: number | null
          pretest_gap: number | null
          pretest_id: string | null
          pretest_maximum: number | null
          remarks: string | null
          rule_version_id: string | null
          section_id: string | null
          section_name: string | null
          session_id: string | null
          student_id: string | null
          student_identifier: string | null
          student_name: string | null
          superseded_at: string | null
          teacher_id: string | null
          threshold: number | null
          version: number | null
        }
        Relationships: [
          {
            foreignKeyName: "assessment_results_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_competency_id_fkey"
            columns: ["competency_id"]
            isOneToOne: false
            referencedRelation: "competencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_corrects_id_fkey"
            columns: ["corrects_id"]
            isOneToOne: true
            referencedRelation: "assessment_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_corrects_id_fkey"
            columns: ["corrects_id"]
            isOneToOne: true
            referencedRelation: "intervention_directory"
            referencedColumns: ["reassessment_id"]
          },
          {
            foreignKeyName: "assessment_results_corrects_id_fkey"
            columns: ["corrects_id"]
            isOneToOne: true
            referencedRelation: "intervention_directory"
            referencedColumns: ["result_id"]
          },
          {
            foreignKeyName: "assessment_results_corrects_id_fkey"
            columns: ["corrects_id"]
            isOneToOne: true
            referencedRelation: "recommendation_directory"
            referencedColumns: ["result_id"]
          },
          {
            foreignKeyName: "assessment_results_corrects_id_fkey"
            columns: ["corrects_id"]
            isOneToOne: true
            referencedRelation: "result_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_pretest_id_fkey"
            columns: ["pretest_id"]
            isOneToOne: false
            referencedRelation: "assessment_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_pretest_id_fkey"
            columns: ["pretest_id"]
            isOneToOne: false
            referencedRelation: "intervention_directory"
            referencedColumns: ["reassessment_id"]
          },
          {
            foreignKeyName: "assessment_results_pretest_id_fkey"
            columns: ["pretest_id"]
            isOneToOne: false
            referencedRelation: "intervention_directory"
            referencedColumns: ["result_id"]
          },
          {
            foreignKeyName: "assessment_results_pretest_id_fkey"
            columns: ["pretest_id"]
            isOneToOne: false
            referencedRelation: "recommendation_directory"
            referencedColumns: ["result_id"]
          },
          {
            foreignKeyName: "assessment_results_pretest_id_fkey"
            columns: ["pretest_id"]
            isOneToOne: false
            referencedRelation: "result_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_rule_version_id_fkey"
            columns: ["rule_version_id"]
            isOneToOne: false
            referencedRelation: "rule_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_results_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "recommendation_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      student_directory: {
        Row: {
          active: boolean | null
          created_at: string | null
          enrolled_at: string | null
          id: string | null
          identifier: string | null
          name: string | null
          search_label: string | null
          section_id: string | null
          section_name: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_enrollments_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      account_request: { Args: never; Returns: undefined }
      change_intervention: {
        Args: {
          p_action: string
          p_id: string
          p_item?: string
          p_notes?: string
          p_timestamp?: string
        }
        Returns: string
      }
      configure_school: {
        Args: { p_data: Json; p_id?: string; p_resource: string }
        Returns: string
      }
      dashboard: { Args: never; Returns: Json }
      record_assessment: {
        Args: {
          p_assessed_at: string
          p_assessment: string
          p_attained: number
          p_corrects?: string
          p_intervention?: string
          p_maximum: number
          p_reason?: string
          p_remarks?: string
          p_student: string
        }
        Returns: string
      }
      record_class_scores: {
        Args: {
          p_assessed_at: string
          p_assessment: string
          p_maximum: number
          p_scores: Json
          p_section: string
        }
        Returns: number
      }
      save_observation: {
        Args: {
          p_id?: string
          p_indicator: string
          p_observed_at: string
          p_remarks?: string
          p_student: string
          p_subject: string
        }
        Returns: string
      }
      set_school_logo: { Args: { p_logo?: string }; Returns: undefined }
    }
    Enums: {
      app_role: "administrator" | "subject_teacher" | "math_teacher"
      assessment_kind: "initial" | "reassessment"
      decision:
        | "regular_instruction"
        | "behavioral_monitoring"
        | "competency_remediation"
        | "contextual_remediation"
      intervention_status:
        | "pending_selection"
        | "selected"
        | "in_progress"
        | "awaiting_reassessment"
        | "closed"
        | "archived"
      validation_state: "draft" | "approved" | "demonstration"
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
      app_role: ["administrator", "subject_teacher", "math_teacher"],
      assessment_kind: ["initial", "reassessment"],
      decision: [
        "regular_instruction",
        "behavioral_monitoring",
        "competency_remediation",
        "contextual_remediation",
      ],
      intervention_status: [
        "pending_selection",
        "selected",
        "in_progress",
        "awaiting_reassessment",
        "closed",
        "archived",
      ],
      validation_state: ["draft", "approved", "demonstration"],
    },
  },
} as const

