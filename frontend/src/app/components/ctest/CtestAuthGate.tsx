'use client';

import RequireAuth from '../auth/RequireAuth';

export default function CtestAuthGate() {
  return <RequireAuth title="Luyện thi C-Test">{null}</RequireAuth>;
}
