export type StateStatus = 'active' | 'coming_soon';

export interface StateInfo {
  code: string;
  name: string;
  name_mm: string;
  status: StateStatus;
  major_cities: string[];
  data_file?: string;
}

export interface StateDataRequest {
  id: string;
  state_code: string;
  state_name: string;
  city?: string;
  categories: string[];
  note: string;
  created_at: string;
}
