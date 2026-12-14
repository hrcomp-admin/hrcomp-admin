// ADMIN only: keep the COMMON default as a maximum, fit rows to the visible viewport.
import {QUERY_PAGE_SIZE} from '../../common_v2/config/pagination-standard.js';
export const MAX_PAGE_SIZE=QUERY_PAGE_SIZE;
export function paginateAdmin(records, requestedPage=1, pageSize=MAX_PAGE_SIZE){
 const size=Math.max(1,Math.min(MAX_PAGE_SIZE,Math.floor(pageSize)||MAX_PAGE_SIZE));
 const pages=Math.max(1,Math.ceil(records.length/size));
 const pageNumber=Math.max(1,Math.min(pages,requestedPage));
 return {records:records.slice((pageNumber-1)*size,pageNumber*size),pageNumber,pages};
}
export function fitAdminPageSize(app){
 const items=[...app.querySelectorAll('.cv2-table tbody tr')].filter(tr=>!tr.querySelector('.cv2-empty'));
 if(!items.length)return null;
 const heights=items.map(tr=>tr.getBoundingClientRect().height);
 const rowHeight=Math.max(1,...heights);
 // Include headers, cards, notes, pagination and current status in fixed height.
 const fixed=app.getBoundingClientRect().bottom+window.scrollY-heights.reduce((a,b)=>a+b,0);
 const available=document.documentElement.clientHeight-fixed-8;
 return Math.max(1,Math.min(MAX_PAGE_SIZE,Math.floor(available/rowHeight)));
}
