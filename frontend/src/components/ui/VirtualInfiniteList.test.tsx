import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { VirtualInfiniteList } from './VirtualInfiniteList';

vi.mock('@tanstack/react-virtual', () => ({
  useWindowVirtualizer: ({ count }: { count: number }) => ({
    getTotalSize: () => count * 200,
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({
        index,
        key: index,
        start: index * 200,
        size: 200,
      })),
    measureElement: vi.fn(),
    options: {},
  }),
}));

interface DemoItem {
  id: string;
  title: string;
}

describe('VirtualInfiniteList', () => {
  const sampleItems: DemoItem[] = [
    { id: '1', title: 'Event One' },
    { id: '2', title: 'Event Two' },
  ];

  it('renders items with listitem a11y attributes, end-of-list note, and live announcement', () => {
    render(
      <VirtualInfiniteList
        items={sampleItems}
        total={2}
        estimateRowHeight={200}
        hasNextPage={false}
        isFetchingNextPage={false}
        fetchNextPage={vi.fn()}
        error={null}
        onRetry={vi.fn()}
        getItemKey={(item) => item.id}
        renderItem={(item) => <div>{item.title}</div>}
        skeletonRow={() => <div>Loading row...</div>}
        emptyState={<div>No items found</div>}
        ariaLabel="Events list"
        itemLabel="events"
      />,
    );

    expect(screen.getByRole('list', { name: 'Events list' })).toBeInTheDocument();
    const listItems = screen.getAllByRole('listitem');
    expect(listItems).toHaveLength(2);
    expect(listItems[0]).toHaveAttribute('aria-setsize', '2');
    expect(listItems[0]).toHaveAttribute('aria-posinset', '1');
    expect(screen.getByText(/you've reached the end/i)).toBeInTheDocument();
    expect(screen.getByText(/showing 2 of 2 events/i)).toBeInTheDocument();
  });

  it('renders skeleton row while fetching next page', () => {
    render(
      <VirtualInfiniteList
        items={sampleItems}
        total={10}
        estimateRowHeight={200}
        hasNextPage
        isFetchingNextPage
        fetchNextPage={vi.fn()}
        error={null}
        onRetry={vi.fn()}
        getItemKey={(item) => item.id}
        renderItem={(item) => <div>{item.title}</div>}
        skeletonRow={() => <div>Skeleton Row Loading</div>}
        emptyState={<div>Empty</div>}
        ariaLabel="Events list"
        itemLabel="events"
      />,
    );

    expect(screen.getByText('Skeleton Row Loading')).toBeInTheDocument();
  });

  it('renders retry button on error and calls onRetry when clicked', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <VirtualInfiniteList
        items={sampleItems}
        total={10}
        estimateRowHeight={200}
        hasNextPage
        isFetchingNextPage={false}
        fetchNextPage={vi.fn()}
        error={new Error('Network failed')}
        onRetry={onRetry}
        getItemKey={(item) => item.id}
        renderItem={(item) => <div>{item.title}</div>}
        skeletonRow={() => <div>Skeleton</div>}
        emptyState={<div>Empty</div>}
        ariaLabel="Events list"
        itemLabel="events"
      />,
    );

    const retryBtn = screen.getByRole('button', { name: /retry/i });
    expect(screen.getByText(/couldn't load more/i)).toBeInTheDocument();
    await user.click(retryBtn);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders emptyState when items array is empty', () => {
    render(
      <VirtualInfiniteList
        items={[]}
        total={0}
        estimateRowHeight={200}
        hasNextPage={false}
        isFetchingNextPage={false}
        fetchNextPage={vi.fn()}
        error={null}
        onRetry={vi.fn()}
        getItemKey={(item: DemoItem) => item.id}
        renderItem={(item) => <div>{item.title}</div>}
        skeletonRow={() => <div>Skeleton</div>}
        emptyState={<div>Nothing here yet</div>}
        ariaLabel="Events list"
        itemLabel="events"
      />,
    );

    expect(screen.getByText('Nothing here yet')).toBeInTheDocument();
  });
});
