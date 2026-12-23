import { Anchor, Stack } from '@mantine/core'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

/** Layout of a step with the way back to the catalog on top. */
export default function UnderCatalogLink({ children }: { children: ReactNode }) {
  return (
    <Stack maw={640} mx="auto">
      <Anchor component={Link} to="/booking" style={{ alignSelf: 'flex-start' }}>
        ← Все типы встреч
      </Anchor>
      {children}
    </Stack>
  )
}
