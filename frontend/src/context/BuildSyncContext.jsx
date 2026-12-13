import {createContext,useContext,useEffect,useCallback,useState} from 'react'
import {apiRequest} from '../data/api'

const Context=createContext(null)
export function BuildSyncProvider({children,user}) {
  const [data,setData]=useState(null)
  const [loadError,setError]=useState('')
  const [activeProjectId,setActiveProjectId]=useState('all')
  const refresh=useCallback(async()=>{
    try {
      const result=await apiRequest('/bootstrap')
      setData(result)
      setActiveProjectId(prev=>result.projects.some(p=>String(p.project_id)===String(prev))?prev:'all')
      setError('')
    } catch(e){setError(e.message);throw e}
  },[])
  useEffect(()=>{refresh().catch(()=>{})},[refresh])
  const rows=path=>(data?.[path]||[]).filter(row=>activeProjectId==='all'||row.project_id==null||String(row.project_id)===String(activeProjectId))
  const save=async(path,method,body)=>{
    await apiRequest('/'+path,{method,body:JSON.stringify(body)})
    await refresh()
  }
  return <Context.Provider value={{user,data,rows,save,refresh,loaded:!!data,loading:!data&&!loadError,loadError,
    activeRole:user.role,activeProjectId,setActiveProjectId,visibleProjects:data?.projects||[]}}>{children}</Context.Provider>
}
export const useBuildSync=()=>useContext(Context)
export const formatMoney=value=>'PKR '+Number(value).toLocaleString('en-PK',{maximumFractionDigits:2})
