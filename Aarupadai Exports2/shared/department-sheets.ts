export type CheckingEntry = {
  pcs: number;
  po?: string;
  pi?: string;
  art: string;
  ts: number;
};

export type CheckingPerson = {
  name: string;
  entries: CheckingEntry[];
  quitAt?: number;
  overtimeHours?: number;
  overtimePay?: number;
};

export type CheckingShiftSetup = {
  con: string;
  lead: string;
  shift: string;
  amt: number;
  count: number;
  rate?: number;
};

export type CheckingShift = {
  setup: CheckingShiftSetup;
  people: CheckingPerson[];
};

export type PackingEntry = {
  pi: string;
  art: string;
  n: number;
  price: number;
  ts: number;
};

export type PackingPerson = {
  name: string;
  entries: PackingEntry[];
  quitAt?: number;
};

export type PackingDay = {
  contractor?: string;
  lead: string;
  people: PackingPerson[];
};

export type DepartmentExport = {
  id: string;
  department: "checking" | "packing";
  createdAt: string;
  payload: CheckingShift | PackingDay;
};
