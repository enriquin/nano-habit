import { Canvas, RoundedRect } from '@shopify/react-native-skia';
import { useState } from 'react';
import { View } from 'react-native';

import { CELL_HEIGHT, CELL_RADIUS, HEATMAP_HEIGHT, layoutCells, type HeatmapProps } from './heatmapLayout';

export function Heatmap({ cells, palette }: HeatmapProps) {
  const [width, setWidth] = useState(0);
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ height: HEATMAP_HEIGHT }}>
      {width > 0 && (
        <Canvas style={{ width, height: HEATMAP_HEIGHT }}>
          {layoutCells(cells, width).map(({ day, level, ...rect }) => (
            <RoundedRect key={day} {...rect} height={CELL_HEIGHT} r={CELL_RADIUS} color={palette[level]} />
          ))}
        </Canvas>
      )}
    </View>
  );
}
