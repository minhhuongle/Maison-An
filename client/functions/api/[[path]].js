import {forward,problem} from '../../cloud/pms.js';

export function onRequest(context) {
  const path=new URL(context.request.url).pathname;
  if (!/^\/api\/(v1|aurelia|guest|public)\//.test(path))
    return problem(404,'Không tìm thấy dịch vụ.','NOT_FOUND');
  return forward(context);
}
