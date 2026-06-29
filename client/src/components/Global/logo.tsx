import { assets } from '../../assets/assets'
import { cn } from '../../lib/utils'

type props = {
  LogoclassName?: string
  NameclassName?: string
}

export default function Logo({LogoclassName, NameclassName}: props) {
  return (
   <div className='flex items-center gap-2 shrink-0'>
    <img src={assets.logo_icon} alt="logo" className={cn("w-8 h-8", LogoclassName)} loading='lazy' />
    <span className={cn('text-[22px] font-medium', NameclassName)}>Pickcart</span>
   </div>
  )
}
