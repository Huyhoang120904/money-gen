export interface AppSettings {
  input_directory: string | null;
  output_directory: string;
  default_profile: "cpu" | "cuda_8gb";
  cuda_available: boolean;
  cuda_reason: string | null;
}

export type AppSettingsChanges = Partial<
  Pick<AppSettings, "input_directory" | "output_directory" | "default_profile">
>;

export interface InputVideoItem {
  name: string;
  relative_path: string;
  byte_size: number;
  modified_at: string;
}

export interface InputVideoListResponse {
  input_directory: string | null;
  items: InputVideoItem[];
  total: number;
}
