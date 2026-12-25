import { useState } from 'react';
import { View } from 'react-native';

import { CELL_HEIGHT, CELL_RADIUS, HEATMAP_HEIGHT, layoutCells, type HeatmapProps } from './heatmapLayout';

/** Mapa de calor: un cuadro por día. */
export function Heatmap({ cells, palette }: HeatmapProps) {
  const [width, setWidth] = useState(0);
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ height: HEATMAP_HEIGHT }}>
      {layoutCells(cells, width).map(({ day, level, x, y, width: cellWidth }) => (
        <View
          key={day}
          style={{
            position: 'absolute',
            left: x,
            top: y,
            width: cellWidth,
            height: CELL_HEIGHT,
            borderRadius: CELL_RADIUS,
            backgroundColor: palette[level],
          }}
        />
      ))}
    </View>
  );
}
