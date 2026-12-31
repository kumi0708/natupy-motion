import unreal as u
L=u.MaterialEditingLibrary
m=u.AssetToolsHelpers.get_asset_tools().create_asset("M_Weave","/Game/Studio",u.Material,u.MaterialFactoryNew())
def node(cls,x,y):
    return L.create_material_expression(m,cls,x,y)
v=node(u.MaterialExpressionVertexColor,-800,0)
uv=node(u.MaterialExpressionTextureCoordinate,-800,300)
c=node(u.MaterialExpressionCustom,-400,0)
c.set_editor_property("code","""
float2 p=Coord*float2(430,280);
float2 fw=fwidth(p);
float fine=saturate(1-max(fw.x,fw.y)*.45);
float threads=sin(6.283185*p.y)*sin(3.14159*p.x)+.45*cos(6.283185*(p.x+p.y));
float fleck=frac(sin(dot(floor(p),float2(41.21,13.37)))*43758.5)-.5;
float weave=1+fine*.23*threads+.09*fleck;
float edge=abs(Coord.x-.5);
float seam=abs(edge-(.115+.019*cos(Coord.y*6.28)));
float trim=smoothstep(.001,.003,seam);
float stitch=(1-smoothstep(.0003,.0014,abs(seam-.004)))*smoothstep(-.55,.15,cos(Coord.y*620));
float band=smoothstep(.002,.004,abs(Coord.y-.289));
float3 base=lerp(float3(.014,.024,.039),Tint,trim*band);
return (base+.115*stitch)*weave;
""")
args=[]
for name in ["Tint","Coord"]:
    a=u.CustomInput()
    a.set_editor_property("input_name",name)
    args.append(a)
c.set_editor_property("inputs",args)
L.connect_material_expressions(v,"",c,"Tint")
L.connect_material_expressions(uv,"",c,"Coord")
L.connect_material_property(c,"",u.MaterialProperty.MP_BASE_COLOR)
r=node(u.MaterialExpressionConstant,-350,450)
r.set_editor_property("r",.59)
L.connect_material_property(r,"",u.MaterialProperty.MP_ROUGHNESS)
m.set_editor_property("two_sided",True)

u.EditorAssetLibrary.save_loaded_asset(m)
