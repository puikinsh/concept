import { render as list, grid, metric, link, field, edit } from './focus-common.js';
import { report } from './data/dashboard-report.js';
import { money, record } from './data/report-tools.js';

export function render(ctx) {
  const key = 'concept.order-states.v1';
  const options = report('').options;
  const filter = field('Status','status','',options);
  const model = {
    title:'Fulfillment queue',columns:report('').columns,filters:[filter],
    rows:()=>report(filter.querySelector('select').value).rows.map(({cells,weight})=>({
      cells,id:cells[0].slice(1),value:weight,state:options.find(item=>item[1]===cells[3])?.[0],
    })),
    summary:rows=>[grid(...options.slice(1).map(([id,name])=>{
      const group = rows.filter(r=>r.state===id);
      return metric(name,group.length,money(group.reduce((n,r)=>n+r.value,0)));
    }))],
    controls:({id,state,cells})=>[edit(cells[0],state,options.slice(1),value=>model.update(()=>{
      localStorage.setItem(key,JSON.stringify({...record(key,{}),[id]:value}));
    })),link('View order','index.html?order='+id)],
  };
  list(ctx,model);
}
