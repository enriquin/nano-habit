import { useWindowDimensions } from 'react-native';

/** ¿Se ha pedido en el sistema una letra tan grande que lo que iba en una línea ya no cabe? */
export const useLargeText = (): boolean => useWindowDimensions().fontScale >= 1.3;
