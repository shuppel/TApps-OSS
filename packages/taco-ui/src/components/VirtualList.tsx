/**
 * VirtualList Component
 *
 * A reusable virtual list wrapper using @tanstack/solid-virtual.
 * Efficiently renders large lists by only mounting visible items.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { For, JSX } from 'solid-js';
import { createVirtualizer } from '@tanstack/solid-virtual';

interface VirtualListProps<T> {
  items: T[];
  itemHeight: number;
  renderItem: (item: T, index: number) => JSX.Element;
  overscan?: number;
  class?: string;
  style?: JSX.CSSProperties;
}

export function VirtualList<T>(props: VirtualListProps<T>) {
  let parentRef: HTMLDivElement | null = null;

  const virtualizer = createVirtualizer({
    get count() {
      return props.items.length;
    },
    getScrollElement: () => parentRef,
    estimateSize: () => props.itemHeight,
    get overscan() {
      return props.overscan ?? 5;
    },
  });

  return (
    <div
      ref={(el) => {
        parentRef = el;
      }}
      class={props.class}
      style={{
        height: '100%',
        overflow: 'auto',
        ...props.style,
      }}
    >
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative',
        }}
      >
        <For each={virtualizer.getVirtualItems()}>
          {(virtualItem) => {
            const item = props.items[virtualItem.index];
            return (
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: `${virtualItem.size}px`,
                  transform: `translateY(${virtualItem.start}px)`,
                }}
              >
                {props.renderItem(item, virtualItem.index)}
              </div>
            );
          }}
        </For>
      </div>
    </div>
  );
}
