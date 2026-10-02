async function request(path,options={}){
  const base=import.meta.env.DEV ? "http://localhost:3000" : "";
  const response=await fetch(`${base}/api/${path}`, {
    credentials:"include",
    ...options
  });

  const text=await response.text();

  let data={};
  try{
    data=text?JSON.parse(text):{};
  }catch{
    data={message:text};
  }

  if(!response.ok){
    throw new Error(data.error||data.message||`Request failed (${response.status})`);
  }

  return data;
}

export const apiGet=path=>request(path);

export const apiPost=(path,body)=>request(path,{
  method:"POST",
  headers:{"Content-Type":"application/json"},
  body:JSON.stringify(body)
});

export const apiPatch=(path,body)=>request(path,{
  method:"PATCH",
  headers:{"Content-Type":"application/json"},
  body:JSON.stringify(body)
});

export const apiDelete=(path,body)=>request(path,{
  method:"DELETE",
  headers:{"Content-Type":"application/json"},
  body:JSON.stringify(body)
});

export async function apiForm(path,form){
  return request(path,{
    method:"POST",
    body:form
  });
}
