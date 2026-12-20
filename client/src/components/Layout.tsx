import {NavLink,Outlet,useLocation} from 'react-router-dom'
import {Layers,ChartColumn,Users,FileDown,Settings,LogOut} from 'lucide-react'
import {useAuth} from '../context/AuthContext'
export function Layout(){
 const {user,logout}=useAuth(),loc=useLocation()
 const links=[['/','Pipeline',Layers],['/leads','Leads & import',Users],['/dashboard','Analytics',ChartColumn],['/reports','Reports',FileDown],['/admin','Admin',Settings]] as const
 return <><div className="prototype"><nav aria-label="Workspace"><img alt="LeadScope" className="logo" src="/Logo.svg"/>
 {links.map(([to,label,I])=>to==='/admin'&&user?.role!=='ADMIN'?null:<NavLink key={to} title={label} aria-label={label} to={to} className={({isActive})=>isActive?'rail on':'rail'}><I/></NavLink>)}
 <button className="push" aria-label="Sign out" title="Sign out" onClick={logout}><LogOut/></button>
 <span className="user" title={user?.name}>{user?.name.split(' ').map(v=>v[0]).join('').slice(0,2)}</span></nav></div>
 <div className="desk"><div className="prototype"><header><NavLink className="brand" to="/">LeadScope</NavLink><span className="workspace">Basixera Tech</span><span className="demo end">{user?.name} · {user?.role.toLowerCase()}</span><NavLink className="primary" to="/?new=1">＋ New lead</NavLink></header></div>
 <div className={loc.pathname==='/'?'':'py-7'}><Outlet/></div></div></>
}
