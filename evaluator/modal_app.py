import modal

app = modal.App("springforth-evaluator")

image = (
    modal.Image.debian_slim(python_version="3.12")
    .uv_sync(
        uv_project_dir=".",
        frozen=True,
        extra_options="--no-dev",
        uv_version="0.13.10",
    )
    .add_local_python_source("springforth_eval", "vendor", copy=True)
)

evaluator_secret = modal.Secret.from_name(
    "springforth-evaluator",
    required_keys=["EVALUATOR_TOKEN"],
)


@app.function(
    image=image,
    secrets=[evaluator_secret],
    cpu=1.0,
    memory=2048,
    min_containers=0,
    max_containers=3,
    scaledown_window=120,
    timeout=300,
)
@modal.asgi_app(label="api")
def api():
    from springforth_eval.api import create_app

    return create_app()
