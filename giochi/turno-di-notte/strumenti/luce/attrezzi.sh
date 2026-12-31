#!/bin/bash
# Prepara gli attrezzi della luce fuori dal progetto (in /opt/asset/luce) e compila cottura.cpp. Si puo' rilanciare quando si vuole.
#   Embree 4.4 (Apache 2.0): intestazioni da GitHub, libreria dal pacchetto embreex. OpenImageDenoise 2.5 (Apache 2.0): dal pacchetto pyoidn. Meshoptimizer 0.22 (MIT): da GitHub.
set -e
QUI=$(cd "$(dirname "$0")" && pwd); D=/opt/asset/luce; PY=/opt/blender/venv/bin/python; mkdir -p $D/embree/include/embree4 $D/meshopt
$PY -c 'import embreex' 2>/dev/null || uv pip install --python $PY embreex==4.4.0.post1
[ -d $D/pyoidn/pyoidn ] || uv pip install --python $PY --no-deps --target $D/pyoidn pyoidn
for f in meshoptimizer.h simplifier.cpp allocator.cpp; do [ -s $D/meshopt/$f ] || curl -sSf -o $D/meshopt/$f https://raw.githubusercontent.com/zeux/meshoptimizer/v0.22/src/$f; done
cd $D/embree/include/embree4
for f in rtcore.h rtcore_buffer.h rtcore_builder.h rtcore_common.h rtcore_device.h rtcore_geometry.h rtcore_quaternion.h rtcore_ray.h rtcore_scene.h; do [ -s $f ] || curl -sSf -o $f https://raw.githubusercontent.com/RenderKit/embree/v4.4.0/include/embree4/$f; done
cat > rtcore_config.h <<'H'
#pragma once
#define RTC_VERSION_MAJOR 4
#define RTC_VERSION_MINOR 4
#define RTC_VERSION_PATCH 0
#define RTC_VERSION 40400
#define RTC_VERSION_STRING "4.4.0"
#define RTC_MAX_INSTANCE_LEVEL_COUNT 1
#define EMBREE_SYCL_GEOMETRY_CALLBACK 0
#define EMBREE_MIN_WIDTH 0
#define RTC_MIN_WIDTH EMBREE_MIN_WIDTH
#define RTC_NAMESPACE_BEGIN
#define RTC_NAMESPACE_END
#define RTC_NAMESPACE_USE
#define RTC_API_EXTERN_C extern "C"
#define RTC_API_EXTERN_CPP extern "C++"
#define RTC_API RTC_API_EXTERN_C
#define RTC_API_CPP RTC_API_EXTERN_CPP
#define RTC_SYCL_INDIRECTLY_CALLABLE
#define RTC_SYCL_API RTC_API
H
L=$($PY -c 'import embreex, os; print(os.path.join(os.path.dirname(os.path.dirname(embreex.__file__)), "embreex.libs"))'); E=$(ls $L | grep libembree4 | head -1)
g++ -std=c++17 -O3 -march=native -fno-math-errno -fno-trapping-math -shared -fPIC -Wall -Wno-misleading-indentation -I $D/embree/include -I $D/meshopt $QUI/cottura.cpp $QUI/semplifica.cpp $D/meshopt/simplifier.cpp $D/meshopt/allocator.cpp -o $D/libcottura.so.tmp -L$L -l:$E -Wl,-rpath,$L -lpthread
mv $D/libcottura.so.tmp $D/libcottura.so; echo "pronto: $D/libcottura.so"
