import { Component, type ReactNode } from 'react'

/** Galat di dalamnya tidak ikut mengosongkan bagian halaman yang lain. */
export class PenangkapGalat extends Component<{ children: ReactNode; ganti: (ulangi: () => void) => ReactNode; onGalat?: () => void }, { galat: boolean }> {
  override state = { galat: false }
  static getDerivedStateFromError() {
    return { galat: true }
  }
  override componentDidCatch() {
    this.props.onGalat?.()
  }
  override render() {
    return this.state.galat ? this.props.ganti(() => this.setState({ galat: false })) : this.props.children
  }
}
