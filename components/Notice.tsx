/** 문제를 알리는 줄. 무엇이 일어났는지와 다시 할 수 있는 단추를 함께 보여 준다. */
export default function Notice({ children, onRetry, extra }: { children: React.ReactNode; onRetry?: () => void; extra?: React.ReactNode }) {
  return (
    <div role="alert" className="solid flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border-2 border-danger bg-surface px-3 py-2 text-sm font-bold text-danger">
      <span className="min-w-0 flex-1 basis-60">{children}</span>
      {extra}
      {onRetry && <button type="button" className="btn btn-main" onClick={onRetry}>다시 하기</button>}
    </div>
  );
}
