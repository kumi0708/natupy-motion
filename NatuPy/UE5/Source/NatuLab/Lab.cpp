#include "Lab.h"
#include "ChestView.h"
#include "Engine/Canvas.h"
#include "UnrealClient.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "GameFramework/PlayerController.h"
#include "Async/Async.h"
#include "HAL/FileManager.h"
IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl,NatuLab,"NatuLab");

namespace
{
const TCHAR* Sizes[] = {TEXT("100"),TEXT("200"),TEXT("300"),TEXT("400"),TEXT("534.21"),TEXT("635.07"),TEXT("743.54"),TEXT("859.93"),TEXT("984.55")};
const TCHAR* Conditions[] = {TEXT("none"),TEXT("bra"),TEXT("sports"),TEXT("bikini")};
const TCHAR* Clips[] = {TEXT("run"),TEXT("walk"),TEXT("jump"),TEXT("run_unseen"),TEXT("dance"),TEXT("run_fitted"),TEXT("input")};
// 38 rest vectors, then timestamp and 38 displacement vectors per sample.
constexpr int Rest = 114, Stride = 118;
}

ALabMode::ALabMode()
{
 HUDClass = ALabHUD::StaticClass();
 DefaultPawnClass = nullptr;
}

bool ALabHUD::LoadClip(const FString& Path)
{
 TUniquePtr<FArchive> Reader(IFileManager::Get().CreateFileReader(*Path));
 if(!Reader) return false;
 const int64 Bytes=Reader->TotalSize();
 const int64 Values=Bytes/sizeof(double);
 if(Bytes%sizeof(double) || Values<Rest+2*Stride || Values>MAX_int32 || (Values-Rest)%Stride) return false;
 TArray<double> Samples;
 Samples.SetNumUninitialized(int32(Values));
 Reader->Serialize(Samples.GetData(),Bytes);
 if(Reader->IsError()) return false;
 for(double Value:Samples) if(!FMath::IsFinite(Value)) return false;
 if(Samples[Rest]!=0) return false;
 for(int32 i=Rest+Stride;i<Samples.Num();i+=Stride)
  if(Samples[i]<=Samples[i-Stride]) return false;
 Data=MoveTemp(Samples);
 return true;
}

void ALabHUD::Calculate()
{
 if(Chest) Chest->Cloth.Reset();
 Data.Reset();
 Frame=0;
 TimeSec=0;
 if(Motion<3)
 {
  FString Path=FPaths::ProjectContentDir()/FString::Printf(TEXT("Motion/%s-%s-%s.bin"),Clips[Motion],Sizes[SizeIndex],Conditions[Support]);
  if(!LoadClip(Path)){ Status=TEXT("Clip unavailable"); return; }
  Status=TEXT("60 Hz    /    NatuPy Motion Studio");
  return;
 }
 Status=TEXT("Computing...");
 FString Dir=FPaths::ConvertRelativePathToFull(FPaths::ProjectDir());
 FString Source=Dir+(Motion==6 ? TEXT("Saved/input.csv") : FString::Printf(TEXT("../validation/%s.csv"),Clips[Motion]));
 FString Args=FString::Printf(TEXT("\"%srender.py\" \"%s\" \"%sSaved/NatuPy\" %s %s %.2f %.2f --adult"),
 *Dir,*Source,*Dir,Sizes[SizeIndex],Conditions[Support],Soft,Damp);
 Job=Async(EAsyncExecution::ThreadPool,[Args]() -> FString {
  int32 Code=-1;
  FString Error;
  if (!FPlatformProcess::ExecProcess(TEXT("python.exe"),*Args,&Code,nullptr,&Error) || Code!=0)
  {
   UE_LOG(LogTemp,Error,TEXT("NatuPy: %s"),*Error);
   return TEXT("Check Python / CSV in Output Log. Press R to retry.");
  }
  return FString();
 });
}

TArray<FVector> ALabHUD::DisplacementsCM(bool Right) const
{
 TArray<FVector> Points;
 if(Data.Num()>Rest)
 {
  const double* D=Data.GetData()+Rest+Frame*Stride+1+(Right?57:0);
  for(int i=0;i<19;++i,D+=3) Points.Add(FVector(D[2],-D[0],D[1])*100);
 }
 return Points;
}

void ALabHUD::Controls()
{
 FKey TestKey;
#if !UE_BUILD_SHIPPING
 // Exercise the normal HUD controls and save rendered frames in a standalone test run.
 static const bool PreviewTest=FParse::Param(FCommandLine::Get(),TEXT("NatuLabPreviewTest"));
 if(PreviewTest && !Job.IsValid())
 {
  static int32 Step=0;
  static const FKey Sequence[]={EKeys::Enter,EKeys::SpaceBar,EKeys::P,EKeys::V,EKeys::C,
   EKeys::M,EKeys::G,EKeys::G,EKeys::T,EKeys::SpaceBar,EKeys::M,EKeys::P,EKeys::Home};
  if(Step%20==0 && Step/20<UE_ARRAY_COUNT(Sequence)) TestKey=Sequence[Step/20];
  if(Step%20==15)
  {
   FString File=FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir()/FString::Printf(TEXT("Preview%d.png"),Step/20));
   FScreenshotRequest::RequestScreenshot(File,false,false);
  }
  if(++Step==20*UE_ARRAY_COUNT(Sequence)) FPlatformMisc::RequestExit(false);
 }
#endif
 auto Hit=[this,TestKey](FKey Key){return Key==TestKey || PlayerOwner->WasInputKeyJustPressed(Key);};
 if(!Confirmed)
 {
  if(Hit(EKeys::Enter)){Confirmed=true; Calculate();}
  return;
 }
 if(Job.IsValid())
 {
  if(!Job.IsReady()) return;
  Status=Job.Get();
  Job=TFuture<FString>();
  if(!Status.IsEmpty()) return;
  if(!LoadClip(FPaths::ProjectSavedDir()/TEXT("NatuPy/motion.bin")))
  { Status=TEXT("Invalid preview data"); return; }
  Status=TEXT("Exported   /   Saved/NatuPy/L.csv + R.csv");
 }
 if(Hit(EKeys::V)) SizeIndex=(SizeIndex+1)%9;
 else if(Hit(EKeys::C)) Support=(Support+1)%4;
 else if(Hit(EKeys::M)) Motion=(Motion+1)%7;
 else if(Motion>=3 && Hit(EKeys::S)) Soft=Soft>=2?1:Soft+0.25;
 else if(Motion>=3 && Hit(EKeys::D)) Damp=Damp<=0.25?1:Damp-0.25;
 else if(!Hit(EKeys::R))
 {
  if(Hit(EKeys::SpaceBar)) Paused=!Paused;
  if(Hit(EKeys::Left)) Point=(Point+18)%19;
  if(Hit(EKeys::Right) || Hit(EKeys::P)) Point=(Point+1)%19;
  if(Hit(EKeys::T)) Slow=!Slow;
  if(Hit(EKeys::G)) Graph=!Graph;
  if(Hit(EKeys::MouseScrollUp)) Zoom=FMath::Min(1.25,Zoom+.05);
  if(Hit(EKeys::MouseScrollDown)) Zoom=FMath::Max(.65,Zoom-.05);
  if(PlayerOwner->IsInputKeyDown(EKeys::LeftMouseButton)){
   float DX,DY;
   PlayerOwner->GetInputMouseDelta(DX,DY);
   Angle=FMath::Clamp(Angle+DX*.009,-1.35,1.35);
  }
  if(Hit(EKeys::Home)){Angle=.12; Zoom=1; Graph=false; if(Chest) Chest->Cloth.Reset();TimeSec=0; Frame=0; Point=14;}
  return;
 }
 Calculate();
}

void ALabHUD::DrawHUD()
{
 Super::DrawHUD();
 Controls();
 if(!Chest){
  Chest=MakeShared<FChestView>();
  Chest->Init(GetWorld(),PlayerOwner);
 }
 const bool ShowChest=Confirmed && !Graph && !Data.IsEmpty();
 Chest->Mesh->SetVisibility(ShowChest);
 const float Scale=FMath::Min(Canvas->SizeX/1000.f,Canvas->SizeY/600.f);
 const float X=(Canvas->SizeX-1000*Scale)/2, Y=(Canvas->SizeY-600*Scale)/2;
 const FLinearColor Ink(.84f,.91f,1), Muted(.35f,.48f,.64f), Mint(.12f,.91f,.73f), Gold(1,.52f,.2f);
 auto Label=[&](float A,float B,const FString& T,FLinearColor Color,float FontSize=1.25f){
  DrawText(T,Color,X+A*Scale,Y+B*Scale,GEngine->GetLargeFont(),FontSize*Scale*GEngine->GetMediumFont()->GetMaxCharHeight()/GEngine->GetLargeFont()->GetMaxCharHeight());
 };
 auto Box=[&](float A,float B,float W,float H,FLinearColor Color){
  DrawRect(Color,X+A*Scale,Y+B*Scale,W*Scale,H*Scale);
 };
 DrawRect(FLinearColor(.006f,.009f,.015f),0,0,ShowChest?X+315*Scale:Canvas->SizeX,Canvas->SizeY);
 DrawRect(FLinearColor(.006f,.009f,.015f),0,Y+530*Scale,Canvas->SizeX,Canvas->SizeY);
 if(Confirmed) Box(315,0,1,530,FLinearColor(.06f,.09f,.11f));
 Label(36,28,TEXT("NatuPy"),Ink,2.5);
 Label(174,42,TEXT("MOTION LAB"),Mint,1.08f);
 if(!Confirmed)
 {
  Label(75,230,TEXT("Motion analysis"),Ink,2.25);
  Label(75,300,TEXT("Press ENTER to confirm the subject is an adult and start."),Mint,1.6);
  return;
 }
 Box(36,85,243,1,FLinearColor(.06f,.09f,.11f));
 Label(36,100,TEXT("MODEL    /    38 POINTS"),Muted,1.04f);
 const FString Values[]={FString(Clips[Motion]),FString(Sizes[SizeIndex])+TEXT(" mL"),FString(Conditions[Support]),
 FString::Printf(TEXT("%.2f"),Soft),FString::Printf(TEXT("%.2f"),Damp)};
 const TCHAR* Keys[]={TEXT("M   Motion"),TEXT("V   Volume"),TEXT("C   Support"),TEXT("S   Softness"),TEXT("D   Damping")};
 for(int i=0;i<(Motion<3?3:5);i++)
 {
  Label(36,138+i*36,Keys[i],Muted);
  Label(178,138+i*36,Values[i],Ink);
 }
 Label(36,496,Status,Mint,1.f);
 Label(36,556,TEXT("SPACE  Play    T  Speed    G  View    Drag / wheel  3D    Left / Right  Point    HOME  Reset"),Muted,1.05f);
 if(Data.IsEmpty()) return;
 int Count=(Data.Num()-Rest)/Stride;
 auto Stamp=[&](int I){return Data[Rest+Stride*I];};
 double Duration=Stamp(Count-1)+(Motion<3?1./60:0);
 if(!Paused) TimeSec+=GetWorld()->GetDeltaSeconds()*(Slow?.25:1.);
 if(TimeSec>=Duration){TimeSec=FMath::Fmod(TimeSec,Duration); Frame=0;}
 while(Frame+1<Count && Stamp(Frame+1)<=TimeSec) ++Frame;
 Box(0,530,1000,2,Muted);
 Box(0,530,1000*TimeSec/Duration,2,Mint);
 Label(820,555,FString::Printf(TEXT("%s   %.2f / %.2f s"),Paused?TEXT("II"):TEXT(">"),TimeSec,Duration),Ink);
 const int Next=(Frame+1)%Count;
 const double Alpha=(TimeSec-Stamp(Frame))/((Next?Stamp(Next):Duration)-Stamp(Frame));
 double D[117];
 for(int i=0;i<117;++i)
  D[i]=FMath::Lerp(Data[Rest+Frame*Stride+1+i],Data[Rest+Next*Stride+1+i],Alpha);
 static const TCHAR* Names[]={TEXT("T1"),TEXT("T2"),TEXT("U1"),TEXT("U2"),TEXT("U3"),TEXT("U4"),TEXT("U5"),TEXT("M1"),TEXT("M2"),TEXT("M3"),TEXT("M4"),TEXT("M5"),TEXT("N1"),TEXT("N2"),TEXT("N3"),TEXT("N4"),TEXT("N5"),TEXT("B2"),TEXT("B3")};
 Label(36,345,TEXT("SELECTED POINT"),Muted,1.f);
 Label(36,370,Names[Point],Ink,2.2f);
 Label(178,384,Slow?TEXT("0.25x"):TEXT("1x"),Mint);
 if(ShowChest)
 {
  Chest->Update(Data.GetData(),D,Paused?0.:GetWorld()->GetDeltaSeconds()*(Slow?.25:1.),Angle,Zoom,double(Canvas->SizeX)/Canvas->SizeY);
  Label(36,425,FString::Printf(TEXT("Left       %+.2f mm"),1000*D[3*Point+1]),Mint);
  Label(36,455,FString::Printf(TEXT("Right     %+.2f mm"),1000*D[3*Point+58]),Gold);
  Label(354,38,TEXT("CHEST    /    3D"),Muted,1.05f);
  return;
 }
 Label(354,38,TEXT("Vertical displacement"),Ink,1.9f);
 Label(913,48,TEXT("mm"),Muted);
 double Peak=5.;
 auto Sample=[&](int I,int Side){return 1000.*Data[Rest+I*Stride+2+Point*3+Side*57];};
 for(int i=0;i<Count;++i) for(int j=0;j<2;++j) Peak=FMath::Max(Peak,FMath::Abs(Sample(i,j)));
 Peak=5.*FMath::CeilToDouble(Peak/5.);
 const FLinearColor Grid(.038f,.06f,.091f);
 for(int i=0;i<=4;i++)
 {
  float U=411+135*i,V=179+66*i;
  Box(U,179,1,264,Grid);
  Box(411,V,540,1,i==2?Muted:Grid);
  Label(345,V-9,FString::Printf(TEXT("%.1f"),Peak*(1.-.5*i)),Muted,1.f);
  Label(U-14,457,FString::Printf(TEXT("%.2f"),Duration*i/4.),Muted,1.f);
 }
 Label(616,490,TEXT("Time (seconds)"),Muted,1.f);
 const float Cursor=411+540*TimeSec/Duration;
 Box(Cursor,179,1,264,Ink);
 for(int j=0;j<2;++j)
 {
  const auto Color=j?Gold:Mint;
  const double Value=D[Point*3+1+j*57]*1000.;
  Box(356+j*305,110,10,10,Color);
  Label(380+j*305,103,FString::Printf(TEXT("%s    %+.2f mm"),j?TEXT("Right"):TEXT("Left"),Value),Color,1.35f);
  for(int i=1;i<Count;++i)
   DrawLine(X+Scale*(411+540*Stamp(i-1)/Duration),Y+Scale*(311-132*Sample(i-1,j)/Peak),
            X+Scale*(411+540*Stamp(i)/Duration),Y+Scale*(311-132*Sample(i,j)/Peak),Color,Scale*1.8f);
  Box(Cursor-3,308-132*Value/Peak,6,6,Color);
 }
}
