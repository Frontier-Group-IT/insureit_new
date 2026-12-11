"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { getVehicleBrandLogo } from "@/lib/vehicle-brand-logo";

// Prefer below when the full compact panel fits; otherwise use the roomier side.
// CSS bottom anchoring keeps a short/filtered upward list against the input.
function vehicleDropdownPlacement(anchorTop: number, anchorBottom: number, viewportTop: number, viewportBottom: number) {
  const below=Math.max(0,viewportBottom-anchorBottom-10);
  const above=Math.max(0,anchorTop-viewportTop-10);
  const upward=below<300&&above>below;
  return {upward,maxHeight:Math.min(300,upward?above:below)};
}

type Option = { value:string; label:string };
type Props = { name:string; className:string; options:Option[]; placeholder:string; required?:boolean; custom?:boolean; searchPlaceholder:string };
export function VehicleSearchSelect({name,className,options,placeholder,required,custom=false,searchPlaceholder}:Props) {
  const anchor=useRef<HTMLInputElement|HTMLSelectElement|null>(null);
  const panel=useRef<HTMLDivElement>(null);
  const search=useRef<HTMLInputElement>(null);
  const id=useId();
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState("");
  const [selected,setSelected]=useState("");
  const [active,setActive]=useState(0);
  const [position,setPosition]=useState<{top?:number;bottom?:number;left:number;width:number;maxHeight:number;upward:boolean}|null>(null);
  const [dark,setDark]=useState(false);
  const filtered=options.filter(o=> (o.label+" "+o.value).toLowerCase().includes(query.trim().toLowerCase())).slice(0,custom?30:100);
  const choices=[...(!required&&!query?[{value:"",label:placeholder}]:[]),...filtered,...(custom&&query.trim()&&!options.some(o=>o.value.toLowerCase()===query.trim().toLowerCase())?[{value:query.trim().slice(0,100),label:"Use "+query.trim().slice(0,100)}]:[])];
  function close(restore=false) {setOpen(false);setQuery("");setActive(0);if(restore)anchor.current?.focus({preventScroll:true});}
  function measure() {
    const el=anchor.current;if(!el)return;
    const r=el.getBoundingClientRect(), viewport=window.visualViewport;
    const bottom=(viewport?.offsetTop??0)+(viewport?.height??window.innerHeight);
    const right=(viewport?.offsetLeft??0)+(viewport?.width??window.innerWidth);
    const leftEdge=viewport?.offsetLeft??0;
    const width=Math.min(Math.max(r.width,200),Math.max(0,right-leftEdge-12));
    const {upward,maxHeight}=vehicleDropdownPlacement(r.top,r.bottom,viewport?.offsetTop??0,bottom);
    setPosition({...(upward?{bottom:window.innerHeight-r.top+4}:{top:r.bottom+4}),left:Math.max(leftEdge+6,Math.min(r.left,right-width-6)),width,maxHeight,upward});
    setDark(el.closest('[data-customer-theme="dark"]')!==null);
  }
  function show() {if(open){close();return;}setSelected(anchor.current?.value??"");setQuery("");setActive(0);measure();setOpen(true);}
  useEffect(()=>{
    const el=anchor.current;if(!el)return;
    const sync=()=>setSelected(el.value);
    sync();el.addEventListener("input",sync);el.addEventListener("change",sync);
    const form=el.form;const reset=()=>requestAnimationFrame(sync);form?.addEventListener("reset",reset);
    return()=>{el.removeEventListener("input",sync);el.removeEventListener("change",sync);form?.removeEventListener("reset",reset);};
  },[]);
  useEffect(()=>{
    if(!open)return;
    search.current?.focus({preventScroll:true});
    const outside=(e:PointerEvent)=>{const target=e.target as Node;if(!anchor.current?.contains(target)&&!panel.current?.contains(target))close();};
    const reposition=()=>measure();
    document.addEventListener("pointerdown",outside);window.addEventListener("resize",reposition);window.addEventListener("scroll",reposition,true);
    window.visualViewport?.addEventListener("resize",reposition);window.visualViewport?.addEventListener("scroll",reposition);
    return()=>{document.removeEventListener("pointerdown",outside);window.removeEventListener("resize",reposition);window.removeEventListener("scroll",reposition,true);window.visualViewport?.removeEventListener("resize",reposition);window.visualViewport?.removeEventListener("scroll",reposition);};
  },[open]);
  function choose(value:string) {
    const el=anchor.current;if(!el)return;
    el.value=value;el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));setSelected(value);close(true);
  }
  function keys(e:KeyboardEvent<HTMLInputElement|HTMLSelectElement>) {
    if(e.key==="Tab"){if(open)close();return;}
    if(e.key==="Escape"){if(open){e.preventDefault();close(true);}return;}
    if(["Enter"," ","ArrowDown","ArrowUp"].includes(e.key)){e.preventDefault();show();}
  }
  function searchKeys(e:KeyboardEvent<HTMLInputElement>) {
    if(e.key==="Escape"){e.preventDefault();close(true);}
    else if(e.key==="Tab"){close(true);}
    else if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();const next=Math.max(0,Math.min(choices.length-1,active+(e.key==="ArrowDown"?1:-1)));setActive(next);const item=panel.current?.querySelector<HTMLElement>('[data-option-index="'+next+'"]');if(item){const list=item.parentElement;if(list){if(item.offsetTop<list.scrollTop)list.scrollTop=item.offsetTop;else if(item.offsetTop+item.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=item.offsetTop+item.offsetHeight-list.clientHeight;}}}
    else if(e.key==="Enter"){e.preventDefault();if(choices[active])choose(choices[active].value);}
  }
  const shared={name,required,className:className+" vehicle-search-anchor", "aria-expanded":open,"aria-controls":open?id:undefined,"aria-haspopup":"listbox" as const,onKeyDown:keys,onPointerDown:(e:React.PointerEvent)=>{if(e.button===0){e.preventDefault();show();}},onClick:(e:React.MouseEvent)=>e.preventDefault()};
  return <>
    {custom?<input {...shared} ref={el=>{anchor.current=el;}} defaultValue="" placeholder={placeholder} maxLength={100} onChange={e=>setSelected(e.target.value)} onBeforeInput={e=>e.preventDefault()} onPaste={e=>e.preventDefault()} onDrop={e=>e.preventDefault()}/>:<select {...shared} ref={el=>{anchor.current=el;}} defaultValue=""><option value="">{placeholder}</option>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>}
    {open&&position&&createPortal(<div ref={panel} className="vehicle-search-overlay" data-dark={dark} data-placement={position.upward?"above":"below"} style={{position:"fixed",top:position.top,bottom:position.bottom,left:position.left,width:position.width,maxHeight:position.maxHeight}} onClick={e=>e.stopPropagation()}>
      <input ref={search} role="combobox" aria-label={searchPlaceholder} aria-expanded={true} aria-controls={id} aria-activedescendant={choices[active]?id+"-"+active:undefined} placeholder={searchPlaceholder} value={query} onChange={e=>{setQuery(e.target.value);setActive(0);}} onKeyDown={searchKeys}/>
      <div id={id} role="listbox" aria-label={placeholder} className="vehicle-search-results">
        {choices.map((o,i)=><button key={o.value} id={id+"-"+i} data-option-index={i} type="button" role="option" aria-selected={selected===o.value} tabIndex={-1} data-active={i===active} onPointerMove={()=>setActive(i)} onClick={()=>choose(o.value)}>{custom&&<BrandLogo name={o.value}/>}<span>{o.label}</span>{selected===o.value&&<span aria-hidden="true">✓</span>}</button>)}
        {!choices.length&&<p>No matching results.</p>}
      </div>
    </div>,document.body)}
  </>;
}
function BrandLogo({name}:{name:string}) {
  const src=getVehicleBrandLogo(name);
  const [failed,setFailed]=useState(false);
  return src&&!failed?<img src={src} alt="" onError={()=>setFailed(true)}/>:<ChevronDown aria-hidden="true" size={14}/>;
}
