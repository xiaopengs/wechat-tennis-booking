// Types for wechat-tennis-booking

export interface TimeSlot {
  time: string;        // "09:00-10:00"
  available: boolean;
  price?: number;     // 元
  courtId?: string;
  courtName?: string;
}

export interface Court {
  id: string;
  name: string;       // "1号场"
  type: string;       // "室内"
  slots: TimeSlot[];
}

export interface VenueDay {
  date: string;       // "2026-04-02"
  courts: Court[];
  fetchedAt: Date;
}

export interface BookingTarget {
  dates: string[];    // ["2026-04-03", "tomorrow"]
  timeSlots: string[]; // ["09:00-10:00", "10:00-11:00"]
  courts?: string[];  // 偏好场地，undefined = 不挑
  maxPrice?: number;  // 价格上限
}

export interface Account {
  name: string;
  venueId: string;    // e.g. "102549"
  salesItemId: string; // e.g. "100704"
  cookie?: string;     // WeChat cookie (for booking phase)
}

export interface NotificationConfig {
  type: 'serverchan' | 'feishu';
  webhook: string;
}

export interface PollingConfig {
  intervalSeconds: number;
  waitlistCheckInterval?: number;
}

export interface AppConfig {
  accounts: Account[];
  targets: {
    accountRef: string;
    dates: string[];
    timeSlots: string[];
    courts?: string[];
    maxPrice?: number;
  }[];
  notifications: NotificationConfig;
  polling: PollingConfig;
}

// API Response types
export interface ApiResponse<T = unknown> {
  code: number;
  data: T;
  msg: string;
  requestId?: string;
  timestamp?: number;
}

export interface VenueOrderItem {
  courtId: string;
  courtName: string;
  courtType?: string;
  slotId?: string;
  startTime?: string;
  endTime?: string;
  price?: number;
  status?: number; // 0=可预约, 1=已满, 2=候补
  canBook?: boolean;
}

export interface VenueOrderListData {
  list: VenueOrderItem[];
  [key: string]: unknown;
}

export interface VenueCalendarItem {
  date: string;
  openTime?: string;
  closeTime?: string;
  available?: boolean;
}

export interface SportVenueConfig {
  venueName?: string;
  openTime?: string;
  closeTime?: string;
  advanceBookingDays?: number;
}
