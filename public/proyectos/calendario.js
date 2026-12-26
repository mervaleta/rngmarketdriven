'use strict';
/* The confirmed calendar is defined here. Only tasks with actual dates belong in Gantt.
 * The inventory remains visible even when a date is not yet defined. */
const confirmedTasks = [
  {id:'manija-2027',name:'Revista Manija · edición anual',start:'2026-12-01',end:'2027-11-30',progress:0}
];
const container=document.getElementById('gantt-enhanced'), fallback=document.getElementById('gantt-fallback');
if(container && fallback && typeof Gantt==='function'){
 try {
  container.hidden=false;
  new Gantt('#gantt-enhanced',confirmedTasks,{view_mode:'Month',view_mode_select:true,language:'es',scroll_to:'2026-12-01',infinite_padding:false,readonly:true,show_expected_progress:false,popup:()=>false,bar_height:28,padding:22});
  if(container.querySelector('svg'))fallback.hidden=true;
  else container.hidden=true;
 } catch(e){container.hidden=true;fallback.hidden=false;}
}
