import { gunakanKeadaan } from '../keadaan'
import { Ikhtisar } from './simulator/Ikhtisar'
import { PosSimulator } from './simulator/PosSimulator'

export function PanelSimulator() {
  const pos = gunakanKeadaan((s) => s.pos)
  return pos === 'ringkasan' ? <Ikhtisar /> : <PosSimulator key={pos} pos={pos} />
}
