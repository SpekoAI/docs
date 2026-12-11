import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export function Guide({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <div className="guide">
      <Icon size={20} strokeWidth={1.65} aria-hidden />
      <div>{children}</div>
    </div>
  );
}
