import unreal as u
L = u.MaterialEditingLibrary
m = u.AssetToolsHelpers.get_asset_tools().create_asset("M_Race", "/Game/Studio", u.Material, u.MaterialFactoryNew())

def node(cls,x,y):
    return L.create_material_expression(m,cls,x,y)

uv=node(u.MaterialExpressionTextureCoordinate,-900,300)
v=node(u.MaterialExpressionVertexColor,-900,0)
def shader(code,prop,y,scalar=False):
    c=node(u.MaterialExpressionCustom,-430,y)
    c.set_editor_property("code",code)
    if scalar:
        c.set_editor_property("output_type",u.CustomMaterialOutputType.CMOT_FLOAT1)
    args=[]
    for name in ["Tint","Coord"]:
        a=u.CustomInput()
        a.set_editor_property("input_name",name)
        args.append(a)
    c.set_editor_property("inputs",args)
    L.connect_material_expressions(v,"",c,"Tint")
    L.connect_material_expressions(uv,"",c,"Coord")
    L.connect_material_property(c,"",prop)

# UV.x bands identify knit torso, knit limbs, rubber, painted shell, visor.
P=u.MaterialProperty
shader("""
if(Coord.x>=2) return Tint;
float2 uv=frac(Coord);
float2 p=uv*(Coord.x<1?float2(350,220):float2(125,160));
float fine=saturate(1-length(fwidth(p))*.34);
float yarn=sin(6.283185*p.y)*cos(3.14159*p.x)+.38*cos(6.283185*(p.x+p.y));
float seam=abs(abs(uv.x-.5)-(Coord.x<1?.115+.019*cos(uv.y*6.28):.19));
float trim=smoothstep(.0006,.003,seam);
float stitch=(1-smoothstep(.0004,.002,abs(seam-.005)))*smoothstep(-.5,.2,cos(uv.y*540));
return (Tint*(.38+.62*trim)+.14*stitch)*(1+fine*.25*yarn);
""",P.MP_BASE_COLOR,0)
shader("""
if(Coord.x>=2) return float3(0,0,1);
float2 p=frac(Coord)*(Coord.x<1?float2(350,220):float2(125,160));
float fine=saturate(1-length(fwidth(p))*.35);
return normalize(float3(.21*fine*sin(6.283*p.x),.16*fine*cos(6.283*p.y+sin(p.x*3.14)),1));
""",P.MP_NORMAL,240)
shader("return Coord.x>=4?.105:Coord.x>=3?.28:Coord.x>=2?.71:.54+.08*sin(Coord.y*150);",P.MP_ROUGHNESS,480,True)
shader("return Coord.x>=4?.68:Coord.x>=3?.35:0;",P.MP_METALLIC,710,True)
m.set_editor_property("two_sided",True)
u.EditorAssetLibrary.save_loaded_asset(m)
