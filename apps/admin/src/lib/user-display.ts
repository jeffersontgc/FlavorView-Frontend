type UserName = { firstName: string; lastName: string };

export const getFullName = ({ firstName, lastName }: UserName): string => `${firstName} ${lastName}`.trim();

export const getInitials = ({ firstName, lastName }: UserName): string =>
  [firstName, lastName].map((name) => name.trim().charAt(0).toLocaleUpperCase('es')).join('');
