// 3D / AR is shown in the admin only when root enabled it for the restaurant
export const isArEnabled = ({ arDishesActive }: { arDishesActive: boolean }): boolean => arDishesActive;
