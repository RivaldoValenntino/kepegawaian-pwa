export interface LoginRequest {
  username: string;
  password: string;
  device_id?: string;
  device_token?: string;
}

export interface AuthUser {
  stts?: number;
  emp_id: number;
  name: string;
  nup: string;
  group_id?: number;
  group?: string;
  emp_status?: string;
  userid_machine?: string | number | null;
  office_id?: number;
  position_id?: number;
  department_id?: number;
  emp_photo?: string;
  office?: string;
  position?: string;
  department?: string;
  subdepartment?: string;
  position_level?: number;
  is_absentlocation?: number;
  emp_group?: string;
  is_absen_webview?: number;
  is_pwa?: number;
  device_token?: string | null;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
  must_change_password?: boolean;
}

export interface RuleLocation {
  off_id: number | string;
  off_name: string;
  latitude: number | string;
  longitude: number | string;
  radius: number | string;
  is_main?: number | string;
}

export interface HolidayItem {
  tanggal?: string;
  tgl?: string;
  keterangan?: string;
  nama?: string;
  jenis_tgl?: string;
}

export interface CutiItem {
  id?: number;
  tgl_mulai?: string;
  tgl_selesai?: string;
  alasan?: string;
  jenis?: string;
  status?: string;
}

export interface LemburItem {
  id?: number;
  tanggal?: string;
  jam_mulai?: string;
  jam_selesai?: string;
  keterangan?: string;
  status?: string;
}

export interface ShiftItem {
  tanggal: string;
  kd_shift_group?: string;
  id_shift_group?: number;
  is_libur?: number;
  jam_mulai?: string;
  jam_selesai?: string;
  batas_masuk_1?: string;
  batas_masuk_2?: string;
  batas_pulang_1?: string;
  batas_pulang_2?: string;
  batas_toleransi?: string;
}

export interface AbsensiRulesData {
  emp_id?: number;
  is_shift: number;
  emp_group?: string;
  id_shift_group?: number | null;
  tanggal?: string;
  waktu_sekarang?: string;
  batas_masuk_1?: string | null;
  batas_masuk_2?: string | null;
  batas_pulang_1?: string | null;
  batas_pulang_2?: string | null;
  batas_toleransi?: string | null;
  is_absenluar: number;
  is_active_face_scan?: number;
  is_late?: number;
  is_absen_in?: number;
  is_absen_out?: number;
  is_regular_absen_blocked?: number;
  regular_absen_block_reason?: string | null;
  is_today_weekend?: number;
  is_today_holiday?: number;
  message_scheduler_in?: string | null;
  message_scheduler_out?: string | null;
  message_isabsenluar?: string | null;
  holiday_list?: HolidayItem[];
  locations: RuleLocation[];
  is_already_in: number;
  is_already_out: number;
  is_already_lembur_in: number;
  message_absen_in?: string;
  message_absen_out?: string;
  is_already_lembur_out: number;
  is_cuti?: number;
  is_libur?: number;
  has_lembur_today?: number;
  is_lembur_wajib_alokasi?: number;
  cuti_list?: CutiItem[];
  lembur_list?: LemburItem[];
  shift_list?: ShiftItem[];
}

export interface AbsensiRulesResponse {
  status: number;
  message: string;
  data: AbsensiRulesData;
}

export interface ProfileSectionField {
  key: string;
  label: string;
  value?: string;
}

export interface ProfileSection {
  title: string;
  fields: ProfileSectionField[];
}

export interface AbsentInformationResponse {
  name: string;
  nup: string;
  department: string;
  department_label?: string;
  subdepartment?: string;
  parent_department?: string;
  parent_department_label?: string;
  office: string;
  position: string;
  emp_photo?: string;
  email?: string;
  phone?: string;
  address?: string;
  is_sdm?: boolean;
  profile_sections?: ProfileSection[];
  absent_status: string;
  absent_lembur_status: string;
  color_status: string;
  is_approve?: number | null;
  is_rejected?: number;
  catatan_verifikasi?: string | null;
  is_rejected_lembur?: number;
  catatan_verifikasi_lembur?: string | null;
  is_lokasi_masuk?: number;
  is_lokasi_pulang?: number;
  is_absen_in: number;
  is_absen_out: number;
  is_absen_lembur_in: number;
  is_absen_lembur_out: number;
  inpresent: string;
  outpresent: string;
  inphoto: string;
  outphoto: string;
  token?: string;
}

export type AttendanceMethod = 'ABSEN' | 'LEMBUR';
export type AttendanceTypeCode = '1' | '0'; // '1' = Masuk, '0' = Pulang

export interface AbsenUploadRequest {
  latitude: number;
  longitude: number;
  precise_location: number;
  accuracy: number;
  altitude?: number | null;
  altitude_accuracy?: number | null;
  heading?: number | null;
  heading_accuracy?: number | null;
  speed?: number | null;
  speed_accuracy?: number | null;
  is_mocked: number;
  location_timestamp: number;
  version: string;
  location: 1 | 0; // 1 = dalam radius, 0 = luar radius
  filename_face: string;
  filename_location: string;
  filename_letter: string;
  type: AttendanceTypeCode;
  anomaly?: string;
  developer: 'active' | 'inactive';
  method: AttendanceMethod;
  is_pwa: 1;
  time_client: string;
  device_id?: string;
  device_token?: string;
}

export interface AbsenUploadResult {
  name: string;
  nup: string;
  office: string;
  department: string;
  position: string;
  status: string;
  reason?: string;
  date: string;
  time: string;
  location: string;
  photo?: string;
}

export interface RiwayatAbsenItem {
  date: string;
  status: string;
  office?: string;
  inpresent: string;
  outpresent: string;
  breakinpresent?: string;
  breakoutpresent?: string;
  inphoto: string;
  outphoto: string;
  inmedia?: string;
  outmedia?: string;
  kelainan_masuk?: string;
  kelainan_pulang?: string;
  color: string;
  is_approve?: number | null;
  is_rejected?: number;
  catatan_verifikasi?: string | null;
  is_lokasi_masuk?: number;
  is_lokasi_pulang?: number;
}

export interface RiwayatLemburItem {
  date: string;
  status: string;
  inpresent: string;
  outpresent: string;
  inphoto: string;
  outphoto: string;
  inmedia?: string;
  outmedia?: string;
  color: string;
  is_approve?: number | null;
  is_rejected?: number;
  catatan_verifikasi?: string | null;
  is_lokasi_masuk?: number;
  is_lokasi_pulang?: number;
}

export interface RefKelainanItem {
  label: string;
}

export interface GeoFix {
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude: number | null;
  altitudeAccuracy: number | null;
  heading: number | null;
  headingAccuracy: number | null;
  speed: number | null;
  speedAccuracy: number | null;
  timestamp: number;
}

export interface PhotoQueueItem {
  id: string;
  method: AttendanceMethod;
  type: AttendanceTypeCode;
  location?: 0 | 1;
  latitude: number;
  longitude: number;
  preciseLocation: number;
  accuracy: number;
  capturedAtWib: string;
  faceDataUrl: string;
  locationDataUrl?: string | null;
  letterDataUrl?: string | null;
  letterFileName?: string | null;
  letterMimeType?: string | null;
  attempts: number;
  lastError?: string | null;
  createdAt: number;
}

export interface DynamicMenuItem {
  name: string;
  description: string;
  navigation: string;
  image?: string;
  is_pwa?: number | string | boolean | null;
  urutan?: number | string;
}

export interface MobileMenuResponse {
  information: DynamicMenuItem[];
  other: DynamicMenuItem[];
  get_root_url?: string;
  get_base_url?: string;
}

export interface RekapKehadiranItem {
  date: string;
  raw_date?: string;
  status: string;
  inpresent?: string;
  outpresent?: string;
  description?: string;
  color?: string;
  is_rejected?: number;
  catatan_verifikasi?: string | null;
}

export interface RekapKehadiranData {
  hadir: number;
  izin: number;
  tidak_hadir: number;
  tgl_awal?: string;
  tgl_akhir?: string;
  periode_label?: string;
  hadir_items: RekapKehadiranItem[];
  izin_items: RekapKehadiranItem[];
  tidak_hadir_items: RekapKehadiranItem[];
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type?: string;
  route?: string | null;
  payload?: Record<string, unknown> | null;
  is_read: boolean;
  read_at?: string | null;
  created_at?: string;
  time_ago?: string;
}

export interface NotificationListResponse {
  success?: boolean;
  message?: string;
  data: NotificationItem[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
    unread_count: number;
  };
}

export interface BerkasPegawaiItem {
  id?: number | null;
  name: string;
  date: string;
  description: string;
  is_verified: boolean;
  link?: string | null;
}

export interface JenisBerkasItem {
  nama_berkas: string;
  kategori: string;
}

export interface PegawaiDataLabelValue {
  label: string;
  value: string;
}

export interface PegawaiDataResponse {
  employee?: Record<string, unknown>;
  work?: Record<string, unknown>;
  items: PegawaiDataLabelValue[];
  work_items: PegawaiDataLabelValue[];
}

export interface PengumumanItem {
  title: string;
  start_date: string;
  end_date: string;
  description: string;
  image?: string | null;
  pdf?: string | null;
}

export interface StaffAttendanceItem {
  type?: string;
  date: string;
  name: string;
  nup: string;
  department?: string;
  department_label?: string;
  subdepartment?: string;
  occupation?: string;
  status: string;
  inpresent: string;
  outpresent: string;
  inphoto: string;
  outphoto: string;
  color: string;
  is_approve?: number | null;
  is_rejected?: number;
  catatan_verifikasi?: string | null;
  detail_items?: PegawaiDataLabelValue[];
}

export interface GajiSummaryItem {
  key: string;
  label: string;
  value: string;
  is_highlight?: boolean;
}

export interface GajiComponentItem {
  label: string;
  value: string;
  list?: string;
  font_weight?: string;
}

export interface InformasiGajiResponse {
  period_label?: string;
  summary?: {
    name?: string;
    nup?: string;
    position?: string;
    group?: string;
    basic_salary?: string;
    income?: string;
    deduction?: string;
    total?: string;
    period_label?: string;
  };
  summary_items: GajiSummaryItem[];
  allowance: GajiComponentItem[];
  deduction: GajiComponentItem[];
}

export interface AlasanIzinItem {
  alasan_id?: number;
  is_potong_cuti?: number;
  alasan_group?: string;
  label: string;
  min_date?: string | null;
  max_backdate_days?: number;
  min_lead_days?: number;
  date_rule_hint?: string | null;
  attachment_mode?: string;
  allow_camera?: boolean;
  allow_gallery?: boolean;
  allow_file?: boolean;
  attachment_required?: boolean;
}

export type ApiErrorTone = 'warning' | 'info' | 'error';

export interface StructuredApiError {
  message: string;
  reason?: string;
  type?: ApiErrorTone;
  statusCode?: number;
}

export interface IzinAttachmentConfig {
  mode?: string;
  allow_camera?: boolean;
  allow_gallery?: boolean;
  allow_file?: boolean;
  required?: boolean;
}

export interface IzinListItem {
  id: number | string;
  reason: string;
  description: string;
  submission_date: string;
  start_date: string;
  end_date: string;
  date: string;
  status: string | number;
  status_label?: string | null;
  approved_by?: string | null;
  approved_dt?: string | null;
  approved_1?: string | null;
  approved_2?: string | null;
  approved_3?: string | null;
  approve_1?: number | null;
  approve_1_dt?: string | null;
  approve_1_user?: string | null;
  approve_2?: number | null;
  approve_2_dt?: string | null;
  approve_2_user?: string | null;
  approve_3?: number | null;
  approve_3_dt?: string | null;
  approve_3_user?: string | null;
  catatan_1?: string | null;
  catatan_2?: string | null;
  catatan_3?: string | null;
  butuh_asman?: number;
  pemohon_level?: number | null;
  state?: number | string | null;
  file?: string | null;
  can_cancel?: boolean;
}

export interface IzinListBundle {
  items: IzinListItem[];
  form: AlasanIzinItem[];
  attachmentConfig?: IzinAttachmentConfig;
}

export interface VerifikasiPengajuanItem {
  id: number;
  pgw_id: number;
  nup: string;
  nama: string;
  jabatan: string;
  alasan: string;
  alasan_id?: number;
  alasan_ket?: string | null;
  alasan_kode?: string | null;
  keterangan?: string | null;
  tanggal_pengajuan?: string | null;
  tanggal_awal?: string | null;
  tanggal_akhir?: string | null;
  lampiran?: string | null;
  approve_1?: number | null;
  approve_1_dt?: string | null;
  approve_1_user?: string | null;
  approve_1_nama?: string | null;
  approved_1?: string | null;
  approve_2?: number | null;
  approve_2_dt?: string | null;
  approve_2_user?: string | null;
  approve_2_nama?: string | null;
  approved_2?: string | null;
  approve_3?: number | null;
  approve_3_dt?: string | null;
  approve_3_user?: string | null;
  approve_3_nama?: string | null;
  approved_3?: string | null;
  catatan_1?: string | null;
  catatan_2?: string | null;
  catatan_3?: string | null;
  status: number;
  status_label: string;
  state_button: number;
  butuh_asman: number;
  approval_level: number;
  pemohon_level?: number | null;
  is_final_rejected: number;
  is_final_approved: number;
  level?: number;
  create_dt?: string | null;
  update_dt?: string | null;
}

export interface VerifikasiPengajuanListResponse {
  done: VerifikasiPengajuanItem[];
  undone: VerifikasiPengajuanItem[];
}

export interface VerifikasiPengajuanFilterParams {
  period: string;
  searchNama?: string;
  searchNup?: string;
  alasanId?: number | null;
}

export interface KuotaCutiResponse {
  kuota_awal?: number | string;
  sisa_cuti?: number | string;
  sisa_kuota?: number | string;
  akhir_sisa_kuota?: number | string;
  total_cuti?: number | string;
  cuti_terpakai?: number | string;
  keterangan?: string;
  [key: string]: unknown;
}

export interface VerifikasiAbsenLuarItem {
  id: number;
  id_absensi?: number;
  pgw_id?: number;
  name: string;
  nup?: string;
  jabatan?: string;
  level?: number | null;
  sumber?: 'reguler' | 'shift' | string;
  reason?: string;
  time: string;
  time_out?: string;
  date: string;
  raw_date?: string;
  media?: string | null;
  media_out?: string | null;
  status: string;
  ket_absen?: string;
  color?: string;
  is_lokasi_masuk?: number;
  is_lokasi_pulang?: number;
  is_approve: number;
  is_approve_absen_luar?: number;
  is_rejected: number;
  catatan_verifikasi?: string | null;
  rejected_at?: string | null;
  user_approve_absen_luar?: string | null;
  latitude?: string;
  longitude?: string;
  photo?: string;
  photo_location?: string;
  photo_letter?: string;
  status_out?: string;
  color_out?: string;
  latitude_out?: string;
  longitude_out?: string;
  photo_out?: string;
  photo_location_out?: string;
  photo_letter_out?: string;
}

export interface VerifikasiAbsenLuarListResponse {
  done: VerifikasiAbsenLuarItem[];
  undone: VerifikasiAbsenLuarItem[];
  rejected: VerifikasiAbsenLuarItem[];
}

export interface VerifikasiAbsenLemburItem {
  id: number;
  pgw_id?: number;
  nup?: string;
  name: string;
  nama_pegawai?: string;
  jabatan?: string;
  level?: number | null;
  date: string;
  raw_date?: string;
  tanggal_pulang?: string;
  reason?: string;
  alasan_kode?: string;
  description?: string;
  approved_1?: string;
  approve_1?: number | null;
  is_approve: number;
  is_rejected: number;
  catatan_verifikasi?: string | null;
  rejected_at?: string | null;
  user_approve?: string | null;
  is_lokasi_masuk?: number;
  is_lokasi_pulang?: number;
  is_outside?: boolean;
  status: string;
  state?: number;
  time: string;
  time_out?: string;
  media?: string | null;
  media_out?: string | null;
  color?: string;
  latitude?: string;
  longitude?: string;
  photo?: string;
  photo_location?: string;
  photo_letter?: string;
  status_out?: string;
  color_out?: string;
  latitude_out?: string;
  longitude_out?: string;
  photo_out?: string;
  photo_location_out?: string;
  photo_letter_out?: string;
}

export interface VerifikasiAbsenLemburListResponse {
  list: VerifikasiAbsenLemburItem[];
  done: VerifikasiAbsenLemburItem[];
  undone: VerifikasiAbsenLemburItem[];
  rejected: VerifikasiAbsenLemburItem[];
  is_lembur_wajib_verifikasi?: boolean;
}

export interface IzinAbsenLuarItem {
  pgw_id: number;
  nup: string;
  nama: string;
  jabatan: string;
  level?: number | null;
  dept_name?: string;
  subdept_name?: string;
  penempatan?: string;
  dasar: number;
  efektif: number;
  sumber: string;
  rule_id?: number | null;
  rule_nilai?: number | null;
  oleh_sdm?: number;
  oleh_nama?: string | null;
  sdm_terkunci?: number;
  berlaku_mulai?: string | null;
  berlaku_sampai?: string | null;
  alasan?: string | null;
  efektif_istirahat?: number;
  sumber_istirahat?: string;
  rule_id_istirahat?: number | null;
  rule_nilai_istirahat?: number | null;
  oleh_sdm_istirahat?: number;
  oleh_nama_istirahat?: string | null;
  sdm_terkunci_istirahat?: number;
  berlaku_mulai_istirahat?: string | null;
  berlaku_sampai_istirahat?: string | null;
  alasan_istirahat?: string | null;
  can_manage: boolean;
  alasan_tidak_bisa_ubah?: string | null;
  sumber_wewenang?: string;
}

export interface IzinAbsenLuarListResponse {
  is_sdm: boolean;
  can_grant_master_sdm?: boolean;
  items: IzinAbsenLuarItem[];
}

export interface IzinAbsenLuarSetPayload {
  pgw_id: number;
  nilai: 0 | 1;
  mulai?: string | null;
  sampai?: string | null;
  alasan?: string | null;
  jenis: 'SEMUA' | 'ISTIRAHAT';
}

export interface IzinAbsenLuarMutationResponse {
  status: number;
  success?: boolean;
  pesan: string;
  message?: string;
  rule_id?: number | null;
}
