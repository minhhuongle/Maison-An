import {forward,problem} from '../../../cloud/pms.js';

const methods = {me:'GET',properties:'GET',login:'POST',logout:'POST',status:'POST',
  register:'POST',language:'POST',tour:'POST'};

export function onRequest(context) {
  const {request}=context;
  const action=new URL(request.url).pathname.replace(/^\/api\/auth\//,'');
  if (!Object.hasOwn(methods,action)) return problem(404,'Không tìm thấy chức năng.','NOT_FOUND');
  if (request.method!==methods[action]) return problem(405,'Phương thức không hợp lệ.','METHOD');
  if (request.method==='POST' && request.headers.get('x-maisonan-request')!=='1')
    return problem(403,'Yêu cầu không hợp lệ.','REQUEST');
  return forward(context);
}
