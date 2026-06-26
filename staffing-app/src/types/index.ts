export type UserRole = 'admin' | 'staff' | 'customer';

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  phone: string | null;
  created_at: string;
}

export interface StaffDetails {
  id: string;
  experience: string | null;
  roles: string[];
  specialties: string[];
  years_experience: number | null;
  bio: string | null;
  avatar_url: string | null;
  approval_status: 'pending' | 'approved' | 'rejected';
}

export interface ShiftLog {
  staff_id: string;
  assignment_id: string;
  clocked_in_at: string | null;
  clocked_out_at: string | null;
}

export interface StaffProfile {
  id: string;
  full_name: string;
  phone: string | null;
  staff_details: StaffDetails | null;
}

export interface StaffRating {
  id: string;
  staff_id: string;
  assignment_id: string;
  rated_by: string;
  rating: number;
  note: string | null;
  created_at: string;
}

export interface Assignment {
  id: string;
  title: string;
  date: string;
  start_time: string;
  end_time: string | null;
  location: string;
  description: string | null;
  role: string;
  staff_needed: number;
  hourly_rate: number | null;
  status: 'open' | 'closed' | 'cancelled';
  created_by: string;
  created_at: string;
}

export interface AssignmentApplication {
  id: string;
  assignment_id: string;
  staff_id: string;
  status: 'pending' | 'accepted' | 'rejected';
  applied_at: string;
}

export interface CustomerRequest {
  id: string;
  customer_id: string | null;
  assignment_id: string | null;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  event_type: string;
  event_date: string;
  location: string | null;
  event_time: string | null;
  staff_count: number;
  roles_needed: string[];
  description: string | null;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}
