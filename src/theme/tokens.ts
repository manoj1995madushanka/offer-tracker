export const colors = {
  ink: '#14231F',
  muted: '#66736F',
  background: '#F4F7F5',
  surface: '#FFFFFF',
  border: '#E1E9E5',
  primary: '#087F5B',
  primaryDark: '#066348',
  primarySoft: '#E4F4ED',
  accent: '#F2B84B',
  danger: '#B54745',
  shadow: '#12352B',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 36,
} as const;

export const typography = {
  caption: 12,
  body: 14,
  subtitle: 16,
  title: 22,
  display: 30,
} as const;

export const shadows = {
  card: {
    shadowColor: colors.shadow,
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
} as const;

export const bankColors: Record<string, string> = {
  commercial: '#174B8C',
  sampath: '#005B9A',
  hnb: '#143A72',
  ntb: '#6E2468',
  boc: '#8D1C2A',
  seylan: '#1D7656',
  dfcc: '#5E267A',
  hsbc: '#D71920',
  standard: '#008A75',
  ndb: '#3B4B9B',
};

export const formatLkr = (amount: number): string =>
  `Rs. ${Math.round(amount).toLocaleString('en-LK')}`;
