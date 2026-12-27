import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useQuery, useRepository } from '@/data/hooks';
import { groupOf, moveItem, setMembers, type Layout, type LayoutItem, type Move } from '@/domain/groups';
import { rowsOf, type ArrangeRow } from '@/ui/arrangeDrag';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';
import { Sheet, type SheetContent, type SheetOption } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { inkFor, useTheme } from '@/ui/theme';
import { useArrangeDrag } from '@/ui/useArrangeDrag';
import { useLargeText } from '@/ui/useLargeText';

const GAP = 8;

type Menu = { row: Pick<ArrangeRow, 'kind' | 'id'>; choosingGroup?: boolean };

/** Ordena y agrupa los hábitos arrastrando. Al tocar una fila sale lo mismo en un menú, para el lector de pantalla. */
export default function OrderScreen() {
  const router = useRouter();
  const repository = useRepository();
  const { bottom } = useSafeAreaInsets();
  const { colors, scheme } = useTheme();
  // Todas las filas miden lo mismo: el arrastre calcula con ello dónde cae cada una.
  const rowHeight = useLargeText() ? 88 : 60;
  const step = rowHeight + GAP;
  const [closed, setClosed] = useState<ReadonlySet<number>>(new Set());
  const [menu, setMenu] = useState<Menu | null>(null);
  const { habits, groups, layout: saved } = useQuery((r) => ({ habits: r.activeHabits(), groups: r.groups(), layout: r.layout() }));
  const open = (id: number) => setClosed((current) => new Set([...current].filter((item) => item !== id)));
  const save = (layout: Layout) => repository.arrange(layout);
  const { drag, gripProps, scrollProps } = useArrangeDrag({ layout: saved, closed, step, onDrop: save, onUnfold: open });

  const layout = drag?.layout ?? saved;
  const rows = rowsOf(layout, closed);
  const positions = new Map(rows.map(({ key }, i) => [key, i * step]));
  // Las filas que aparecen al desplegar un grupo durante el arrastre van detrás, sin recolocar las demás.
  const painted = drag
    ? [...drag.order.flatMap((key) => rows.find((row) => row.key === key) ?? []), ...rows.filter(({ key }) => !drag.order.includes(key))]
    : rows;
  const target = drag?.row.kind === 'habit' ? groupOf(layout, drag.row.id) : null;

  const infoOf = (kind: LayoutItem['kind'], id: number) => (kind === 'group' ? groups : habits).find((item) => item.id === id)!;

  /** El hábito o el grupo arrastrado sigue al dedo, con sus hábitos detrás. */
  function placeOf(row: ArrangeRow): { top: number; dragging: boolean } {
    const top = positions.get(row.key)!;
    if (!drag) return { top, dragging: false };
    const dragging = row.key === drag.row.key || (drag.row.kind === 'group' && row.groupId === drag.row.id);
    return { top: dragging ? drag.top + top - positions.get(drag.row.key)! : top, dragging };
  }

  function toggleClosed(id: number) {
    const next = new Set(closed);
    if (!next.delete(id)) next.add(id);
    setClosed(next);
  }

  function menuContent({ row: { kind, id }, choosingGroup }: Menu): SheetContent {
    const { name } = infoOf(kind, id);
    const editGroup: SheetOption = { label: 'Editar grupo', onPress: () => router.push({ pathname: '/group/[id]/edit', params: { id } }) };
    const newGroup: SheetOption = { label: 'Nuevo grupo', onPress: () => router.push({ pathname: '/group/new', params: { habit: id } }) };
    if (choosingGroup) {
      const others = groups.map((group): SheetOption => {
        const members = saved.flatMap((item) => (item.kind === 'group' && item.id === group.id ? item.habits : []));
        return { label: group.name, onPress: () => save(setMembers(saved, group.id, [...members, id])) };
      });
      return { title: '¿En qué grupo?', options: [...others, newGroup] };
    }

    const owner = kind === 'habit' ? groupOf(saved, id) : null;
    const inside = saved.flatMap((item) => (item.kind === 'group' && item.id === owner ? item.habits : []));
    const moves: [string, Move][] = [
      ['Subir', 'up'],
      ['Bajar', 'down'],
      ['Mover al principio', 'first'],
      ['Mover al final', 'last'],
    ];
    const index = owner === null ? saved.findIndex((item) => item.kind === kind && item.id === id) : inside.indexOf(id);
    // Los grupos sin hábitos van siempre al final: ni se mueven ni cuentan como puesto.
    const isEmpty = (item: LayoutItem) => item.kind === 'group' && item.habits.length === 0;
    const places = owner === null ? saved.filter((item) => !isEmpty(item)).length : inside.length;
    const movable = index < places;
    // Siempre las cuatro y en el mismo orden: si cambiaran, al repetir el toque se pulsaría otra.
    const options = (movable ? moves : []).map(([label, move]): SheetOption => ({
      label,
      disabled: move === 'up' || move === 'first' ? index === 0 : index === places - 1,
      onPress: () => {
        const next = moveItem(saved.filter((item) => !isEmpty(item)), kind, id, move);
        save([...next, ...saved.filter(isEmpty)]);
        const place = { up: index, down: index + 2, first: 1, last: places }[move];
        // En Android lo lee la propia región activa del panel.
        if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(`Puesto ${place} de ${places}`);
        // Subir y bajar suelen hacer falta varias veces: el menú sigue abierto.
        if (move === 'up' || move === 'down') setMenu({ row: { kind, id } });
      },
    }));
    const message = movable ? `Puesto ${index + 1} de ${places}` : 'Sin hábitos: siempre va al final';
    if (kind === 'group') return { title: name, message, options: [...options, editGroup] };
    if (owner !== null) {
      const release: SheetOption = {
        label: `Sacar de ${infoOf('group', owner).name}`,
        onPress: () => save(setMembers(saved, owner, inside.filter((item) => item !== id))),
      };
      return { title: name, message, options: [...options, release] };
    }
    return { title: name, message, options: [...options, { label: 'Meter en un grupo', onPress: () => setMenu({ row: { kind, id }, choosingGroup: true }) }] };
  }

  return (
    <>
      <Screen
        scroll={scrollProps}
        footer={
          habits.length > 0 && (
            <View style={[styles.footer, { borderTopColor: colors.divider, paddingBottom: bottom + 12 }]}>
              <Button title="Nuevo grupo" onPress={() => router.push('/group/new')} />
            </View>
          )
        }>
        <View style={styles.header}>
          <IconButton icon="back" label="Volver" onPress={() => (router.canGoBack() ? router.back() : router.dismissTo('/settings'))} />
          <Text variant="heading" style={styles.fill}>
            Ordenar y agrupar
          </Text>
        </View>
        <Text variant="small" color="textMuted">
          {habits.length === 0
            ? 'Cuando tengas hábitos, aquí podrás ordenarlos y agruparlos.'
            : 'Arrastra para ordenar, sacar un hábito de su grupo o meterlo en otro. También puedes tocar una fila.'}
        </Text>
        <View style={{ height: rows.length * step }}>
          {painted.map((row) => {
            const { kind, id, groupId } = row;
            const { name, icon, color } = infoOf(kind, id);
            const count = layout.flatMap((item) => (kind === 'group' && item.kind === 'group' && item.id === id ? item.habits : [])).length;
            const detail = count === 0 ? 'Sin hábitos' : `${count} ${count === 1 ? 'hábito' : 'hábitos'}`;
            const ink = inkFor(color, scheme);
            const { top, dragging } = placeOf(row);
            const highlighted = dragging ? colors.accentText : kind === 'group' && target === id ? ink : 'transparent';
            return (
              <Place key={row.key} top={top} dragging={dragging}>
                <View
                  style={[
                    styles.row,
                    { height: rowHeight, backgroundColor: colors.surface, borderColor: highlighted },
                    groupId !== null && styles.member,
                  ]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      kind === 'group' ? `${name}, grupo, ${detail}` : groupId === null ? name : `${name}, en ${infoOf('group', groupId).name}`
                    }
                    accessibilityHint="Abre las opciones para moverlo"
                    onPress={() => setMenu({ row: { kind, id } })}
                    style={styles.main}>
                    <Icon name={icon} color={ink} />
                    <View style={styles.fill}>
                      <Text variant="strong" numberOfLines={kind === 'group' ? 1 : 2} maxFontSizeMultiplier={1.6}>
                        {name}
                      </Text>
                      {kind === 'group' && (
                        <Text variant="caption" color="textMuted" maxFontSizeMultiplier={1.6}>
                          {detail}
                        </Text>
                      )}
                    </View>
                  </Pressable>
                  {kind === 'group' && count > 0 && (
                    <IconButton
                      icon={closed.has(id) ? 'chevron' : 'down'}
                      label={closed.has(id) ? `Mostrar los hábitos de ${name}` : `Ocultar los hábitos de ${name}`}
                      onPress={() => toggleClosed(id)}
                    />
                  )}
                  {kind === 'habit' || count > 0 ? (
                    <View aria-hidden testID={`asa-${row.key}`} {...gripProps(row)} style={styles.grip}>
                      <Icon name="grip" color={colors.textMuted} />
                    </View>
                  ) : null}
                </View>
              </Place>
            );
          })}
        </View>
      </Screen>
      <Sheet content={menu && menuContent(menu)} onClose={() => setMenu(null)} />
    </>
  );
}

/** Coloca una fila en su sitio: la arrastrada va pegada al dedo y las demás se apartan con una transición. */
function Place({ top, dragging, children }: { top: number; dragging: boolean; children: ReactNode }) {
  const y = useSharedValue(top);
  useEffect(() => {
    y.set(dragging ? top : withTiming(top, { duration: 150 }));
  }, [y, top, dragging]);
  // Con `top` y no con una transformación: TalkBack lee las filas según su posición, y no cuenta las transformaciones.
  const style = useAnimatedStyle(() => ({ top: y.get() }));
  return <Animated.View style={[styles.place, dragging && styles.dragging, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -12 },
  footer: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1 },
  place: { position: 'absolute', left: 0, right: 0 },
  dragging: { zIndex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, borderWidth: 2, overflow: 'hidden' },
  member: { marginLeft: 24 },
  main: { flex: 1, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14 },
  grip: { width: 48, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
});
